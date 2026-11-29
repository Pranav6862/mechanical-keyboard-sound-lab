import type { Role, SoundProfile } from '../data/profiles';
import { chooseSample, DIAL_SAMPLE_PATH, sampleRateFor } from './sampleBank';

type Voice = { audio: HTMLAudioElement; busy: boolean; proven: boolean; generation: number };

/** Browser media-element fallback for devices that cannot hear Web Audio output. */
class MediaSound {
  private clips = new Map<string, string>();
  private previewPlayers = new Set<HTMLAudioElement>();
  private pool = new Map<string, Voice[]>();
  private voiceByPlayer = new WeakMap<HTMLAudioElement, Voice>();
  private reuseEnabled = true;
  private customUrl: string | null = null;
  private ambient: HTMLAudioElement | null = null;
  onError: ((message: string) => void) | null = null;

  private wav(samples: Float32Array, rate: number) {
    const bytes = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(bytes);
    const write = (offset: number, text: string) => [...text].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));
    write(0, 'RIFF'); view.setUint32(4, bytes.byteLength - 8, true); write(8, 'WAVE'); write(12, 'fmt ');
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
    view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
    write(36, 'data'); view.setUint32(40, samples.length * 2, true);
    samples.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
    return URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
  }

  private toneUrl() {
    const key = 'test';
    let url = this.clips.get(key);
    if (!url) {
      const rate = 22050, samples = new Float32Array(Math.floor(rate * .42));
      for (let i = 0; i < samples.length; i++) {
        const t = i / rate;
        const env = Math.min(1, t / .035) * Math.pow(Math.max(0, 1 - t / .42), 1.3);
        samples[i] = Math.sin(2 * Math.PI * 520 * t) * env * .16;
      }
      url = this.wav(samples, rate); this.clips.set(key, url);
    }
    return url;
  }

  setCustom(file: File) { this.clearCustom(); this.customUrl = URL.createObjectURL(file); }
  clearCustom() { if (this.customUrl) URL.revokeObjectURL(this.customUrl); this.customUrl = null; }

  /** Reuse only players that already played successfully; otherwise keep the known-good path. */
  private play(url: string, volume: number, rate = 1, preview = false): Promise<void> {
    const reusable = this.reuseEnabled && url.startsWith(`${import.meta.env.BASE_URL}sounds/`);
    const voices = reusable ? this.pool.get(url) ?? [] : [];
    let voice = voices.find(v => !v.busy && v.proven && v.audio.readyState >= 3);
    const wasReused = !!voice;
    if (!voice) {
      const audio = new Audio(url);
      audio.preload = 'auto';
      voice = { audio, busy: false, proven: false, generation: 0 };
      this.voiceByPlayer.set(audio, voice);
      audio.addEventListener('ended', () => {
        const entry = this.voiceByPlayer.get(audio);
        if (entry) entry.busy = false;
        this.previewPlayers.delete(audio);
      });
      // Bound memory. If three notes overlap, use an uncached fourth voice.
      if (reusable && voices.length < 3) { voices.push(voice); this.pool.set(url, voices); }
    }
    const entry = voice;
    const player = entry.audio;
    entry.busy = true;
    const generation = ++entry.generation;
    this.previewPlayers.delete(player);
    try {
      if (wasReused) player.currentTime = 0;
      player.volume = Math.max(0, Math.min(1, volume));
      // Match Web Audio's pitch/rate behavior without time-stretch processing.
      // Older WebKit exposes the same control with a prefix.
      if ('preservesPitch' in player) player.preservesPitch = false;
      const webkitPlayer = player as HTMLAudioElement & { webkitPreservesPitch?: boolean };
      if ('webkitPreservesPitch' in webkitPlayer) webkitPlayer.webkitPreservesPitch = false;
      player.playbackRate = rate;
    } catch (error) {
      entry.busy = false;
      if (wasReused) { this.reuseEnabled = false; return this.play(url, volume, rate, preview); }
      this.onError?.('Audio playback could not start. Please try again.');
      const rejected = Promise.reject(error); void rejected.catch(() => {}); return rejected;
    }
    if (preview) this.previewPlayers.add(player);
    let result: Promise<void>;
    try { result = player.play(); }
    catch (error) {
      entry.busy = false;
      this.previewPlayers.delete(player);
      if (wasReused) { this.reuseEnabled = false; return this.play(url, volume, rate, preview); }
      this.onError?.('Audio playback could not start. Please try again.');
      const rejected = Promise.reject(error); void rejected.catch(() => {}); return rejected;
    }
    const handled = result.then(() => { if (entry.generation === generation) entry.proven = true; }).catch((error: unknown) => {
      if (entry.generation !== generation) return;
      entry.busy = false;
      this.previewPlayers.delete(player);
      if (error instanceof DOMException && error.name === 'AbortError') return;
      if (wasReused) {
        // A browser may suspend an old media element. Fall back to a new one,
        // and keep that known-good method for the rest of this session.
        this.reuseEnabled = false;
        return this.play(url, volume, rate, preview);
      }
      this.onError?.('The browser blocked audio playback. Check that this site is allowed to play sound.');
      throw error;
    });
    // Keyboard calls are fire-and-forget; test() can still await the rejection.
    void handled.catch(() => {});
    return handled;
  }

  test() { return this.play(this.toneUrl(), .8); }
  key(profile: SoundProfile, role: Role, down: boolean, volume: number, pitch: number, depth: number, room: number, useCustom: boolean, preview: boolean) {
    const url = useCustom && this.customUrl ? this.customUrl : chooseSample(profile, down).path;
    // Media fallback uses the same real switch recordings without depending on Web Audio.
    const ratio = useCustom ? 1 : sampleRateFor(profile, role);
    const shaped = Math.max(.5, Math.min(1, .75 + (depth - .5) * .08 - room * .02));
    void this.play(url, volume * (down ? shaped : .65), Math.max(.5, Math.min(2, pitch * ratio * (.98 + Math.random() * .04))), preview);
  }
  ui(profile: SoundProfile, volume: number) { this.key(profile, 'modifier', true, volume * .55, 1.25, .4, 0, false, false); }
  dial(volume: number) { void this.play(DIAL_SAMPLE_PATH, volume * .16, .99 + Math.random() * .02); }
  startAmbient(kind: 'rain' | 'vinyl' | null, volume: number) {
    this.stopAmbient();
    if (!kind) return;
    let url = this.clips.get(kind);
    if (!url) {
      const rate = 22050, samples = new Float32Array(rate * 2);
      let noise = 0;
      for (let i = 0; i < samples.length; i++) {
        noise += (Math.random() * 2 - 1 - noise) * (kind === 'rain' ? .08 : .2);
        samples[i] = noise * .14;
      }
      url = this.wav(samples, rate); this.clips.set(kind, url);
    }
    const audio = new Audio(url); audio.loop = true; audio.volume = Math.max(0, Math.min(1, volume));
    this.ambient = audio;
    void audio.play().catch(() => this.onError?.('The browser blocked audio playback. Check that this site is allowed to play sound.'));
  }
  stopAmbient() { if (this.ambient) { this.ambient.pause(); this.ambient = null; } }
  cancelPreview() {
    for (const audio of this.previewPlayers) {
      const voice = this.voiceByPlayer.get(audio);
      if (voice) { voice.busy = false; voice.generation++; }
      audio.pause();
      if (audio.currentTime !== 0) audio.currentTime = 0;
    }
    this.previewPlayers.clear();
  }
}
export const mediaSound = new MediaSound();
