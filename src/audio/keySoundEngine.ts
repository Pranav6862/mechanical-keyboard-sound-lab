import type { Role, SoundProfile } from '../data/profiles';
import { mediaSound } from './mediaSound';
import { CUSTOM_MAX_SECONDS } from './customUpload';
import { chooseSample, decodeSamples, dialSample, sampleRateFor } from './sampleBank';

/**
 * Keyboard Sound Engine — Web Audio API
 * Uses locally preloaded CC0 recordings, with a procedural fallback if the
 * recordings are unavailable. A compressor limits peaks in safe mode.
 */
export interface EngineParams {
  volume: number;
  thock: number;
  pitch: number;
  reverb: number;
  safe: boolean;
}

const DEFAULTS: EngineParams = { volume: 0.8, thock: 0.65, pitch: 1, reverb: 0.25, safe: true };

class KeySoundEngine {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  limiter: DynamicsCompressorNode | null = null;
  convolver: ConvolverNode | null = null;
  wet: GainNode | null = null;
  noiseBuf: AudioBuffer | null = null;
  customBuf: AudioBuffer | null = null;
  customName: string | null = null;
  params: EngineParams = { ...DEFAULTS };
  profile: SoundProfile | null = null;
  ambientNodes: AudioNode[] = [];
  private previewTimers: number[] = [];
  private previewGain: GainNode | null = null;
  private previewOutput: GainNode | null = null;
  private inPreview = false;
  mediaMode = false;
  lastPeak = 0;

  get unlocked() { return this.mediaMode || (!!this.ctx && this.ctx.state === 'running'); }
  get usingCustom() { return !!this.customBuf; }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC({ latencyHint: 'interactive' });
      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -14;
      this.limiter.knee.value = 20;
      this.limiter.ratio.value = 8;
      this.limiter.attack.value = 0.003;
      this.limiter.release.value = 0.22;
      this.master = this.ctx.createGain();
      this.master.gain.value = this.params.volume;
      this.master.connect(this.limiter);
      this.limiter.connect(this.ctx.destination);
      this.convolver = this.ctx.createConvolver();
      this.wet = this.ctx.createGain();
      this.wet.gain.value = this.params.reverb * 0.14;
      this.convolver.connect(this.wet); this.wet.connect(this.master);
      this.setRoom();
      void decodeSamples(this.ctx);
      const len = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    return this.ctx;
  }

  /** A quiet fixed-level tone tests the browser output independently of saved settings. */
  playTestTone() {
    // The node is allowed to start while the context is suspended; Safari can
    // then associate both start() and resume() with the same user gesture.
    if (!this.ctx || this.ctx.state === 'closed') return false;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 520;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.12, t + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    osc.connect(gain); gain.connect(this.ctx.destination);
    osc.start(t); osc.stop(t + 0.42);
    osc.onended = () => { osc.disconnect(); gain.disconnect(); };
    return true;
  }

  setRoom() {
    if (!this.ctx || !this.convolver) return;
    const dur = 0.38;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const ir = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4);
    }
    this.convolver.buffer = ir;
  }

  setParams(p: Partial<EngineParams>) {
    Object.assign(this.params, p);
    if (this.master) this.master.gain.setTargetAtTime(this.params.volume, this.ctx!.currentTime, 0.015);
    if (this.wet) this.wet.gain.setTargetAtTime(this.params.reverb * 0.14, this.ctx!.currentTime, 0.03);
    if (this.limiter) {
      this.limiter.threshold.value = this.params.safe ? -14 : -3;
      this.limiter.ratio.value = this.params.safe ? 8 : 2;
    }
  }

  /** User-initiated recovery if a browser reports running but produces no sound. */
  resetOutput() {
    this.cancelPreview();
    this.stopAmbient();
    const previous = this.ctx;
    this.ctx = null; this.master = null; this.limiter = null;
    this.convolver = null; this.wet = null; this.noiseBuf = null;
    if (previous && previous.state !== 'closed') void previous.close().catch(() => {});
  }

  setProfile(p: SoundProfile) { this.profile = p; }

  async prepareCustom(file: File, mediaMode: boolean): Promise<AudioBuffer | null> {
    if (mediaMode) return null; // The alternate player uses the validated local file directly.
    const decoded = await this.ensure().decodeAudioData(await file.arrayBuffer());
    if (!Number.isFinite(decoded.duration) || decoded.duration <= 0 || decoded.duration > CUSTOM_MAX_SECONDS + .0001) {
      throw new Error('Clip is too long. Choose audio that is 5 seconds or shorter.');
    }
    return decoded;
  }

  applyCustom(file: File, buffer: AudioBuffer | null): string {
    mediaSound.setCustom(file);
    this.customBuf = buffer;
    this.customName = file.name.replace(/\.[^.]+$/, '') || file.name;
    return this.customName;
  }

  clearCustom() { this.customBuf = null; this.customName = null; mediaSound.clearCustom(); }

  prepareSamples() { return this.ctx && !this.mediaMode ? decodeSamples(this.ctx) : Promise.resolve(); }

  /** Short, local recordings: a real switch transient rather than an oscillator thump. */
  private recorded(p: SoundProfile, role: Role, down: boolean, volume = 1): boolean {
    if (!this.ctx || !this.master) return false;
    const selected = chooseSample(p, down);
    if (!selected.buffer) return false;
    const src = this.ctx.createBufferSource();
    src.buffer = selected.buffer;
    src.playbackRate.value = Math.max(.5, Math.min(2, this.params.pitch * sampleRateFor(p, role) * (.98 + Math.random() * .04)));
    const tone = this.ctx.createBiquadFilter(); tone.type = 'lowpass';
    tone.frequency.value = Math.max(2600, Math.min(10000, p.filterFreq * 2.1));
    const depth = this.ctx.createBiquadFilter(); depth.type = 'lowshelf';
    depth.frequency.value = 220; depth.gain.value = (this.params.thock - .5) * 4;
    const gain = this.ctx.createGain();
    const roleGain: Record<Role, number> = { alpha: 1, space: 1.08, enter: 1.02, backspace: .95, modifier: .82, number: .95 };
    gain.gain.value = volume * roleGain[role] * (down ? .75 : .65) * (.96 + Math.random() * .08);
    src.connect(tone); tone.connect(depth); depth.connect(gain);
    const pan = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    const output = this.previewOutput ?? this.master;
    if (pan) { pan.pan.value = (Math.random() - .5) * .18; gain.connect(pan); pan.connect(output); if (!this.previewOutput && this.convolver) pan.connect(this.convolver); }
    else { gain.connect(output); if (!this.previewOutput && this.convolver) gain.connect(this.convolver); }
    src.start();
    return true;
  }

  /** Soft-attack noise layer — the "felt" texture of a press */
  private noiseLayer(freq: number, decay: number, gain: number, type: BiquadFilterType, when = 0, q = 0.7) {
    if (!this.ctx || !this.master || !this.noiseBuf || !this.convolver) return;
    const t = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.85 + Math.random() * 0.3;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.004); // soft attack, no click harshness
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    // gentle stereo spread
    const pan = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (pan) { pan.pan.value = (Math.random() - 0.5) * 0.35; src.connect(f); f.connect(g); g.connect(pan); pan.connect(this.previewOutput ?? this.master); if (!this.previewOutput) pan.connect(this.convolver); }
    else { src.connect(f); f.connect(g); g.connect(this.previewOutput ?? this.master); if (!this.previewOutput) g.connect(this.convolver); }
    src.start(t, Math.random() * 1.2, decay + 0.08);
  }

  /** Warm sine body — the satisfying thock underneath */
  private bodyLayer(freq: number, decay: number, gain: number, when = 0) {
    if (!this.ctx || !this.master || !this.convolver) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator(); osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * (0.97 + Math.random() * 0.06), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(38, freq * 0.5), t + decay * 0.75);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    osc.connect(g); g.connect(this.previewOutput ?? this.master); if (!this.previewOutput) g.connect(this.convolver);
    osc.start(t); osc.stop(t + decay + 0.02);
  }

  /** Short transient — the tactile "snap" on top */
  private snapLayer(freq: number, gain: number, when = 0.003) {
    if (!this.ctx || !this.master || !this.noiseBuf) return;
    const t = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);
    src.connect(f); f.connect(g); g.connect(this.previewOutput ?? this.master);
    src.start(t, Math.random() * 1.5, 0.05);
  }

  playDown(role: Role, previewProfile?: SoundProfile) {
    if (!this.unlocked) return;
    if (this.mediaMode) {
      const p = previewProfile ?? this.profile;
      if (p) mediaSound.key(p, role, true, this.params.volume, this.params.pitch, this.params.thock, this.params.reverb, !!this.customName && !previewProfile, this.inPreview);
      return;
    }
    if (this.customBuf && !previewProfile) { this.playCustom(true); return; }
    const p = previewProfile ?? this.profile;
    if (!p) return;
    if (this.recorded(p, role, true)) return;
    const pitch = this.params.pitch;
    const thockAmt = this.params.thock;
    const roleGain: Record<Role, number> = { alpha: 1, space: 1.2, enter: 1.12, backspace: 0.95, modifier: 0.78, number: 0.9 };
    const roleFreq: Record<Role, number> = { alpha: 1, space: 0.55, enter: 0.7, backspace: 0.85, modifier: 1.2, number: 1.1 };
    const base = p.baseFreq * pitch * roleFreq[role];
    const g = 0.42 * roleGain[role];
    const tail = p.decay * (0.8 + thockAmt * 0.9);
    if (p.voice) {
      // Original procedural switch model: distinct rounded, resonant and transient
      // layers rather than recordings from the article or its community packs.
      const v = p.voice;
      const body = v === 'thock' ? .70 : v === 'creamy' ? .50 : v === 'low' ? .24 : .33;
      const bodyTail = tail * (v === 'thock' ? .92 : v === 'low' ? .52 : .72);
      this.bodyLayer(base * .78, bodyTail, g * body * (.75 + thockAmt * .4));
      this.noiseLayer(p.filterFreq, tail * (v === 'low' ? .38 : .58), g * (v === 'creamy' ? .47 : .38), 'lowpass');
      this.noiseLayer(base * (v === 'thock' ? 3.1 : 4.8), tail * .55, g * (v === 'clack' ? .32 : .19), 'bandpass', .002, v === 'creamy' ? .8 : 1.3);
      if (p.click > .15) this.snapLayer(Math.max(1800, p.filterFreq * 1.2), g * p.click * (v === 'clack' || v === 'click' ? .24 : .12));
      this.lastPeak = base;
      return;
    }
    // 1) warm body thock
    this.bodyLayer(base * 0.85, tail, g * (0.55 + thockAmt * 0.5));
    // 2) felt texture
    this.noiseLayer(p.filterFreq * (0.55 + thockAmt * 0.45), tail * 0.9, g * (0.5 + thockAmt * 0.4), 'lowpass');
    // 3) tactile snap (scaled by click character)
    if (p.click > 0.08) this.snapLayer(p.filterFreq * 1.6, g * p.click * 0.35);
    // 4) soft bump resonance
    this.noiseLayer(base * 2.4, tail * 0.5, g * 0.22, 'bandpass', 0.004, 1.2);
    this.lastPeak = base;
  }

  playUp(role: Role, previewProfile?: SoundProfile) {
    if (!this.unlocked) return;
    if (this.mediaMode) {
      const p = previewProfile ?? this.profile;
      if (p) mediaSound.key(p, role, false, this.params.volume, this.params.pitch, this.params.thock, this.params.reverb, !!this.customName && !previewProfile, this.inPreview);
      return;
    }
    if (this.customBuf && !previewProfile) { this.playCustom(false); return; }
    const p = previewProfile ?? this.profile;
    if (!p) return;
    if (this.recorded(p, role, false)) return;
    const roleFreq: Record<Role, number> = { alpha: 1, space: 0.6, enter: 0.75, backspace: 0.9, modifier: 1.25, number: 1.1 };
    const f = p.upFreq * this.params.pitch * roleFreq[role];
    const releaseGain = p.voice === 'low' ? 0.09 : p.voice === 'creamy' ? 0.10 : 0.14;
    this.noiseLayer(f * 1.4, p.decay * 0.6, releaseGain, 'bandpass', 0, 1.1);
    this.bodyLayer(f * 0.7, p.decay * 0.5, p.voice === 'creamy' ? 0.05 : 0.08);
  }

  /** Dedicated, dry switch detent: separate from the keyboard's selected sound. */
  playDialTick() {
    if (!this.unlocked || this.params.volume <= 0) return;
    if (this.mediaMode) { mediaSound.dial(this.params.volume); return; }
    if (!this.ctx || !this.master) return;
    const buffer = dialSample();
    if (!buffer) { this.snapLayer(1800, .025); return; }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = .99 + Math.random() * .02;
    const gain = this.ctx.createGain();
    gain.gain.value = .16;
    source.connect(gain); gain.connect(this.master); source.start();
  }

  playUI(kind: 'click' | 'tick' | 'stamp' | 'pop') {
    if (!this.unlocked || !this.profile) return;
    if (this.mediaMode) { mediaSound.ui(this.profile, this.params.volume); return; }
    if (this.recorded(this.profile, 'modifier', true, .3)) { if (navigator.vibrate) navigator.vibrate(6); return; }
    const map = { click: [900, 0.06, 0.22], tick: [1800, 0.04, 0.15], stamp: [220, 0.2, 0.55], pop: [1200, 0.05, 0.2] } as const;
    const [f, d, g] = map[kind];
    this.noiseLayer(f * 2, d, g, 'bandpass');
    this.bodyLayer(f * 0.6, d, g * 0.6);
    if (navigator.vibrate) navigator.vibrate(kind === 'stamp' ? 18 : 6);
  }

  /** Stop pending notes and gently silence any preview audio still playing. */
  cancelPreview() {
    mediaSound.cancelPreview();
    this.previewTimers.forEach(id => window.clearTimeout(id));
    this.previewTimers = [];
    if (this.previewGain && this.ctx) {
      const gain = this.previewGain;
      const now = this.ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now + 0.015);
      window.setTimeout(() => gain.disconnect(), 1100);
      this.previewGain = null;
    }
  }

  /** A short, gently paced preview; an optional profile bypasses custom audio. */
  previewBurst(profile?: SoundProfile) {
    this.cancelPreview();
    if (!this.unlocked) return;
    let output: GainNode | null = null;
    if (!this.mediaMode) {
      if (!this.ctx || !this.master) return;
      output = this.ctx.createGain();
      output.connect(this.master);
      if (this.convolver) output.connect(this.convolver);
      this.previewGain = output;
    }
    const phrase = 'soft quiet keys';
    let delay = 100;
    for (const ch of phrase) {
      const role: Role = ch === ' ' ? 'space' : 'alpha';
      for (const [offset, down] of [[0, true], [80, false]] as const) {
        const id = window.setTimeout(() => {
          this.previewOutput = output;
          this.inPreview = true;
          try { down ? this.playDown(role, profile) : this.playUp(role, profile); }
          finally { this.previewOutput = null; this.inPreview = false; }
        }, delay + offset);
        this.previewTimers.push(id);
      }
      delay += ch === ' ' ? 280 : 135;
    }
  }

  private playCustom(down: boolean) {
    if (!this.ctx || !this.master || !this.customBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.customBuf;
    src.playbackRate.value = this.params.pitch * (down ? 1 : 0.92) * (0.97 + Math.random() * 0.06);
    const g = this.ctx.createGain();
    g.gain.value = (down ? 0.85 : 0.4) * this.params.volume;
    src.connect(g); g.connect(this.previewOutput ?? this.master);
    if (this.convolver && !this.previewOutput) g.connect(this.convolver);
    src.start();
  }

  startAmbient(kind: 'rain' | 'vinyl' | null) {
    this.stopAmbient();
    if (this.mediaMode) { mediaSound.startAmbient(kind, this.params.volume); return; }
    if (!kind || !this.unlocked || !this.noiseBuf || !this.master) return;
    const src = this.ctx!.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = this.ctx!.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = kind === 'rain' ? 900 : 2400;
    const g = this.ctx!.createGain(); g.gain.value = kind === 'rain' ? 0.045 : 0.028;
    src.connect(f); f.connect(g); g.connect(this.master); src.start();
    this.ambientNodes = [src, f, g];
  }

  stopAmbient() {
    mediaSound.stopAmbient();
    this.ambientNodes.forEach(n => { try { (n as AudioBufferSourceNode).stop?.(); } catch { /* noop */ } n.disconnect(); });
    this.ambientNodes = [];
  }
}

export const engine = new KeySoundEngine();
