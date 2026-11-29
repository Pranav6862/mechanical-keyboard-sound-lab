import { useCallback, useEffect, useRef, useState } from 'react';
import { engine } from './audio/keySoundEngine';
import { mediaSound } from './audio/mediaSound';
import { checkCustomFile } from './audio/customUpload';
import { prefetchSamples, bankFor } from './audio/sampleBank';
import { createBridge } from './input/keyboardBridge';

const isDesktop = typeof window !== 'undefined' && !!(window as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
const invokeNative = (command: string, args?: Record<string, unknown>): void => {
  const tauri = (window as { __TAURI__?: { core?: { invoke?: (c: string, a?: Record<string, unknown>) => Promise<unknown> } } }).__TAURI__;
  try { void tauri?.core?.invoke?.(command, args)?.catch?.(() => { }); } catch { /* desktop bridge unavailable */ }
};
import { SOUNDS, FEELS, roleForCode, type FeelKey, type SoundProfile } from './data/profiles';
import Dial from './components/Dial';
import KeyboardVisualizer from './components/KeyboardVisualizer';
import PixelHeading from './components/PixelHeading';

function load<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; }
}
function save(key: string, v: unknown) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* noop */ } }

// A public support page is optional; never render an empty or unsafe link.
function supportUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && !!url.hostname && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
const SUPPORT_URL = supportUrl(import.meta.env.VITE_SUPPORT_URL);

type SoundCategory = 'All' | 'Creamy' | 'Deep' | 'Crisp' | 'Soft';
const CATEGORIES: SoundCategory[] = ['Creamy', 'Deep', 'Crisp', 'Soft', 'All'];
function categoryOf(s: SoundProfile): Exclude<SoundCategory, 'All'> {
  if (s.voice === 'thock' || s.feelKey === 'thocky') return 'Deep';
  if (s.voice === 'creamy' || s.feelKey === 'linear') return 'Creamy';
  if (s.voice === 'clack' || s.voice === 'click' || s.feelKey === 'clicky' || s.feelKey === 'tactile') return 'Crisp';
  return 'Soft';
}

// Suggested starting points for these recordings, not universal switch measurements.
const FEEL_MIXES: Record<FeelKey, { volume: number; depth: number; pitch: number; room: number }> = {
  soft:    { volume: 0.60, depth: 0.55, pitch: 0.96, room: 0.10 },
  linear:  { volume: 0.64, depth: 0.55, pitch: 0.98, room: 0.10 },
  tactile: { volume: 0.60, depth: 0.48, pitch: 1.00, room: 0.08 },
  clicky:  { volume: 0.48, depth: 0.42, pitch: 0.96, room: 0.06 },
  thocky:  { volume: 0.64, depth: 0.68, pitch: 0.88, room: 0.12 },
  silent:  { volume: 0.35, depth: 0.50, pitch: 0.94, room: 0.04 },
};

const PALETTES = [
  { id: 'sage', name: 'Sage', accent: '#7A9B8A' },
  { id: 'warm', name: 'Terracotta', accent: '#C67B5C' },
  { id: 'slate', name: 'Slate', accent: '#6B7FA3' },
  { id: 'night', name: 'Night', accent: '#9DB8A6', swatch: '#242832' },
];

export default function App() {
  const [soundId, setSoundId] = useState(() => load('sl.sound', 'cedar'));
  const [feel, setFeel] = useState<FeelKey>(() => load('sl.feel', 'thocky'));
  const [volume, setVolume] = useState(() => load('sl.volume', FEEL_MIXES[feel]?.volume ?? FEEL_MIXES.thocky.volume));
  const [thock, setThock] = useState(() => load('sl.thock', FEEL_MIXES[feel]?.depth ?? FEEL_MIXES.thocky.depth));
  const [pitch, setPitch] = useState(() => load('sl.pitch', FEEL_MIXES[feel]?.pitch ?? FEEL_MIXES.thocky.pitch));
  const [reverb, setReverb] = useState(() => load('sl.reverb', FEEL_MIXES[feel]?.room ?? FEEL_MIXES.thocky.room));
  const [palette, setPalette] = useState(() => load('sl.palette', 'sage'));
  const [safe, setSafe] = useState(() => load('sl.safe', true));
  const [ambient, setAmbient] = useState<'rain' | 'vinyl' | null>(null);
  const [started, setStarted] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [listening, setListening] = useState(true);
  const [pulse, setPulse] = useState(0);
  const [activeKeys, setActiveKeys] = useState<Set<string>>(new Set());
  const [now, setNow] = useState(() => new Date());
  const [previewing, setPreviewing] = useState<string | null>(null);
  const [filter, setFilter] = useState<SoundCategory>(() => categoryOf(SOUNDS.find(s => s.id === load('sl.sound', 'cedar')) ?? SOUNDS[0]));
  const [collectionLimit, setCollectionLimit] = useState(6);
  useEffect(() => { setCollectionLimit(6); }, [filter]);
  const [customName, setCustomName] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [customError, setCustomError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const soundHelpRef = useRef<HTMLDetailsElement>(null);
  const previewTimeout = useRef<number | null>(null);
  const previewGeneration = useRef(0);
  const uploadGeneration = useRef(0);
  const customFile = useRef<File | null>(null);
  const dialDetent = useRef(Math.round(volume * 20));
  const lastDialTick = useRef(-Infinity);
  const lastAudibleVolume = useRef((() => {
    const saved = load('sl.lastAudibleVolume', FEEL_MIXES[feel]?.volume ?? FEEL_MIXES.thocky.volume);
    return typeof saved === 'number' && saved > 0 && saved <= 1 ? saved : FEEL_MIXES.thocky.volume;
  })());
  const [audioError, setAudioError] = useState('');
  const [alternateAudio, setAlternateAudio] = useState(() => load('sl.alternateAudio', false));
  const [testNotice, setTestNotice] = useState('');
  useEffect(() => { if (audioError && soundHelpRef.current) soundHelpRef.current.open = true; }, [audioError, started]);

  const sound = SOUNDS.find(s => s.id === soundId) ?? SOUNDS[0];

  useEffect(() => () => {
    previewGeneration.current++;
    engine.cancelPreview();
    if (previewTimeout.current !== null) window.clearTimeout(previewTimeout.current);
  }, []);

  useEffect(() => { void prefetchSamples(); }, []);
  useEffect(() => { engine.mediaMode = alternateAudio; save('sl.alternateAudio', alternateAudio); }, [alternateAudio, engine]);
  useEffect(() => { document.documentElement.dataset.palette = palette; save('sl.palette', palette); }, [palette]);
  useEffect(() => { save('sl.sound', soundId); engine.setProfile(sound); }, [soundId, sound]);
  useEffect(() => { save('sl.feel', feel); }, [feel]);
  useEffect(() => { save('sl.volume', volume); save('sl.thock', thock); save('sl.pitch', pitch); save('sl.reverb', reverb); save('sl.safe', safe); }, [volume, thock, pitch, reverb, safe]);
  useEffect(() => { engine.setParams({ volume, thock, pitch, reverb, safe }); }, [volume, thock, pitch, reverb, safe]);
  useEffect(() => {
    if (!isDesktop || !started) return;
    invokeNative('set_settings', { volume, sound: bankFor(sound) });
  }, [isDesktop, started, volume, sound]);
  useEffect(() => { if (isDesktop) document.body.classList.add('desktop'); }, []);
  useEffect(() => { if (volume > 0) { lastAudibleVolume.current = volume; save('sl.lastAudibleVolume', volume); } }, [volume]);
  useEffect(() => { dialDetent.current = Math.round(volume * 20); }, [volume]);
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { if (unlocked) engine.startAmbient(volume === 0 ? null : ambient); }, [ambient, unlocked, alternateAudio, volume === 0]);
  useEffect(() => {
    mediaSound.onError = message => setAudioError(message);
    return () => { mediaSound.onError = null; };
  }, []);

  // AudioContext.resume() is asynchronous, especially on the first gesture.
  // Do not claim audio is ready or play a preview until it actually runs.
  const unlock = useCallback(async (): Promise<boolean> => {
    try {
      engine.setProfile(sound);
      if (engine.mediaMode) { setUnlocked(true); return true; }
      const ctx = engine.ensure();
      if (ctx.state !== 'running') {
        await Promise.race([ctx.resume(), new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error('Audio activation timed out')), 2500))]);
      }
      const ready = ctx.state === 'running';
      setUnlocked(ready);
      setAudioError(ready ? '' : 'Sound could not start. Click Enable sound to try again.');
      return ready;
    } catch {
      setUnlocked(false);
      setAudioError('Browser audio did not start. Check site sound permissions, or try alternate audio in Sound help.');
      return false;
    }
  }, [sound]);

  useEffect(() => {
    if (!started) return;
    const bridge = createBridge();
    bridge.start(({ code, role, down }) => {
      // Schedule audio first; visual updates and typing statistics follow it.
      const ready = engine.unlocked;
      if (listening && ready && !isDesktop) down ? engine.playDown(role) : engine.playUp(role);
      else if (listening && down && !isDesktop) void unlock().then(ok => { if (ok) engine.playDown(role); });
      setActiveKeys(prev => { const n = new Set(prev); down ? n.add(code) : n.delete(code); return n; });
      if (!listening || !ready) return;
      if (down) {
        setPulse(p => p + 1);

      }
    });
    return () => bridge.stop();
  }, [started, listening, unlock]);

  useEffect(() => {
    const clear = () => setActiveKeys(new Set());
    window.addEventListener('blur', clear);
    return () => window.removeEventListener('blur', clear);
  }, []);

  const ui = useCallback((k: 'click' | 'tick' | 'stamp' | 'pop') => {
    if (engine.unlocked) engine.playUI(k);
    else void unlock().then(ready => { if (ready) engine.playUI(k); });
  }, [unlock]);

  const testSound = async () => {
    stopPreview();
    setTestNotice('');
    if (engine.mediaMode) {
      try {
        await mediaSound.test();
        setUnlocked(true);
        setAudioError('');
        setTestNotice('Alternate test tone sent. If it is silent, check the site and browser sound permissions.');
      } catch { /* Error details appear above. */ }
    } else {
      // Initiate resume AND schedule the oscillator before yielding the click
      // handler. WebKit may otherwise lose the direct user-gesture context.
      const activating = unlock();
      engine.playTestTone();
      if (await activating) setTestNotice('Test tone sent. If you did not hear it, try restarting standard audio or use alternate audio.');
    }
  };

  const restartStandardAudio = () => {
    stopPreview();
    setAudioError('');
    setTestNotice('');
    engine.resetOutput();
    setUnlocked(false);
    void testSound();
  };

  const enableAlternate = async () => {
    uploadGeneration.current++;
    stopPreview();
    setTestNotice('');
    setAudioError('');
    // Start playback immediately inside the click gesture, before any await.
    try {
      const test = mediaSound.test();
      await test;
      engine.stopAmbient();
      engine.mediaMode = true;
      engine.setProfile(sound);
      setAlternateAudio(true);
      setUnlocked(true);
      setTestNotice('Alternate audio is on. You should have heard a short tone; try a key or a sound preview.');
    } catch { setAudioError('Alternate audio was blocked. Check this site’s sound permissions or try another browser.'); }
  };

  const useStandardAudio = () => {
    uploadGeneration.current++;
    stopPreview();
    engine.stopAmbient();
    engine.mediaMode = false;
    setAlternateAudio(false);
    setUnlocked(false);
    setAudioError('');
    setTestNotice('Standard audio selected. Press Test sound to start it.');
    // Alternate mode plays directly from the local file; prepare it for Web Audio too.
    const file = customFile.current;
    const generation = uploadGeneration.current;
    if (file && !engine.customBuf) {
      void engine.prepareCustom(file, false).then(buffer => {
        if (generation === uploadGeneration.current && customFile.current === file && !engine.mediaMode) engine.applyCustom(file, buffer);
      }).catch(() => {
        if (generation === uploadGeneration.current && customFile.current === file && !engine.mediaMode) {
          engine.clearCustom(); customFile.current = null; setCustomName(null);
          setCustomError('This file cannot be decoded in standard audio. Try another file or alternate audio.');
        }
      });
    }
  };

  const pressVisualKey = (code: string) => {
    const role = roleForCode(code);
    if (!isDesktop && engine.unlocked) engine.playDown(role);
    else void unlock().then(ready => { if (ready && !isDesktop) engine.playDown(role); });
    setActiveKeys(prev => new Set(prev).add(code));
    setPulse(p => p + 1);
  };
  const releaseVisualKey = (code: string) => {
    setActiveKeys(prev => { const n = new Set(prev); n.delete(code); return n; });
    if (!isDesktop && engine.unlocked) engine.playUp(roleForCode(code));
  };

  const setDialVolume = (next: number) => {
    const detent = Math.round(next * 20);
    const crossed = detent !== dialDetent.current;
    dialDetent.current = detent;
    const time = performance.now();
    // Respect existing mute/pause state; never unlock audio or switch modes.
    if (crossed && volume > 0 && next > 0 && listening && engine.unlocked && time - lastDialTick.current >= 75) {
      engine.playDialTick();
      lastDialTick.current = time;
    }
    setVolume(next);
  };

  const applyFeelMix = (f: FeelKey) => {
    const mix = FEEL_MIXES[f];
    setVolume(mix.volume);
    setThock(mix.depth);
    setPitch(mix.pitch);
    setReverb(mix.room);
  };

  const pickFeel = (f: FeelKey) => {
    uploadGeneration.current++; customFile.current = null; setCustomError('');
    stopPreview();
    setFeel(f); applyFeelMix(f); ui('tick');
    const match = SOUNDS.find(s => s.feelKey === f);
    if (match) { setSoundId(match.id); setFilter(categoryOf(match)); engine.clearCustom(); setCustomName(null); }
  };

  const pickSound = (id: string) => {
    uploadGeneration.current++; customFile.current = null; setCustomError('');
    stopPreview();
    setSoundId(id); engine.clearCustom(); setCustomName(null);
    const s = SOUNDS.find(x => x.id === id);
    if (s) { if (s.feelKey !== feel) applyFeelMix(s.feelKey); setFeel(s.feelKey); }
    ui('click');
  };

  const stopPreview = () => {
    previewGeneration.current++;
    engine.cancelPreview();
    if (previewTimeout.current) { clearTimeout(previewTimeout.current); previewTimeout.current = null; }
    setPreviewing(null);
  };

  const toggleMute = () => {
    if (volume > 0) {
      lastAudibleVolume.current = volume;
      save('sl.lastAudibleVolume', volume);
      stopPreview();
      setVolume(0);
    } else {
      setVolume(lastAudibleVolume.current);
    }
  };

  const preview = async (id: string) => {
    if (isDesktop) {
      const target = SOUNDS.find(x => x.id === id);
      if (target) invokeNative('preview_sound', { sound: bankFor(target) });
      setPreviewing(id);
      if (previewTimeout.current !== null) window.clearTimeout(previewTimeout.current);
      previewTimeout.current = window.setTimeout(() => setPreviewing(null), 900);
      return;
    }
    stopPreview();
    const generation = previewGeneration.current;
    const s = SOUNDS.find(x => x.id === id);
    if (!s || !(await unlock()) || generation !== previewGeneration.current) return;
    await engine.prepareSamples();
    if (generation !== previewGeneration.current) return;
    setPreviewing(id);
    engine.previewBurst(s);
    previewTimeout.current = window.setTimeout(() => { setPreviewing(null); previewTimeout.current = null; }, 2600);
  };

  const previewCustom = async () => {
    stopPreview();
    const generation = previewGeneration.current;
    if (!(await unlock()) || generation !== previewGeneration.current) return;
    setPreviewing('__custom__');
    engine.previewBurst();
    previewTimeout.current = window.setTimeout(() => { setPreviewing(null); previewTimeout.current = null; }, 2600);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const generation = ++uploadGeneration.current;
    const mode = engine.mediaMode;
    setCustomError('');
    // Start activation while still in the file selection/drop gesture (important in Safari).
    const activating = unlock();
    try {
      await checkCustomFile(file);
      if (generation !== uploadGeneration.current || mode !== engine.mediaMode) return;
      if (!(await activating)) {
        if (generation === uploadGeneration.current) setCustomError('Enable sound, then choose your file again.');
        return;
      }
      const buffer = await engine.prepareCustom(file, mode);
      if (generation !== uploadGeneration.current || mode !== engine.mediaMode) return;
      stopPreview();
      customFile.current = file;
      const name = engine.applyCustom(file, buffer);
      setCustomName(name);
      engine.previewBurst();
    } catch (error) {
      if (generation === uploadGeneration.current) setCustomError(error instanceof Error && error.message ? error.message : 'Could not read this audio file. Try a different format.');
    }
  };

  const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const shown = filter === 'All' ? SOUNDS : SOUNDS.filter(s => categoryOf(s) === filter);

  const slider = (label: string, value: number, min: number, max: number, step: number, onChange: (v: number) => void, fmt: (v: number) => string) => (
    <label className="block">
      <span className="flex justify-between text-xs font-semibold"><span className="opacity-55">{label}</span><span className="tabular-nums">{fmt(value)}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(+e.target.value)} className="w-full mt-1.5" style={{ ['--fill' as string]: (((value - min) / (max - min)) * 100) + '%' }} aria-label={label} />
    </label>
  );

  if (!started) {
    return (
      <main className="welcome-screen">
        <div className="welcome-content">
          <div className="welcome-orbit" aria-hidden="true"><span>♪</span></div>
          <p className="welcome-name">SOUND LAB</p>
          <h1 className="serif">A little sound studio<br /><em>for your keyboard.</em></h1>
          <p className="welcome-description">Find your feel. Make every keystroke your own.</p>
          <button type="button" className="welcome-start press" onClick={() => { void unlock(); setStarted(true); }}>
            Click to start <span aria-hidden="true">↗</span>
          </button>
          <p className="welcome-audio-note">Sound plays through your selected speakers or headphones.</p>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen pb-16">
      {/* Header — editorial, not template */}
      <header className="sticky top-0 z-40 px-5 sm:px-8 py-4" style={{ background: 'color-mix(in srgb, var(--paper) 88%, transparent)', backdropFilter: 'blur(14px)' }}>
        <div className="site-header-inner max-w-5xl mx-auto flex items-baseline gap-4">
          <span className="serif text-xl sm:text-2xl font-semibold tracking-tight whitespace-nowrap">Sound Lab</span>
          <span className="hidden sm:inline text-xs opacity-45 italic serif">a small studio for keyboard sounds</span>
          <div className="site-header-actions ml-auto flex items-center gap-3">
            {SUPPORT_URL
              ? <a className="coffee-link press" href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" aria-label="Buy me a coffee (opens in a new tab)" title="Buy me a coffee"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 8h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5V8Zm12 1h1.5a2.5 2.5 0 0 1 0 5H17M7 21h10M9 3v2m4-2v2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg><span className="coffee-label">Buy me a coffee</span></a>
              : <span className="coffee-link coffee-pending" aria-label="Buy me a coffee — link coming soon" title="Buy me a coffee — link coming soon"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 8h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5V8Zm12 1h1.5a2.5 2.5 0 0 1 0 5H17M7 21h10M9 3v2m4-2v2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg><span className="coffee-label">Buy me a coffee <small>soon</small></span></span>}
            <div className="theme-swatches flex gap-1.5">
              {PALETTES.map(p => (
                <button key={p.id} onClick={() => { setPalette(p.id); ui('tick'); }} className="press w-5 h-5 rounded-full" style={{ background: 'swatch' in p ? p.swatch : p.accent, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.2)', outline: palette === p.id ? '2px solid var(--ink)' : 'none', outlineOffset: 2 }} aria-label={p.name} title={p.name} />
              ))}
            </div>
            <span className="serif text-lg tabular-nums">{clock}</span>
          </div>
        </div>
        <div className="max-w-5xl mx-auto rule mt-3" />
      </header>

      <main className="px-5 sm:px-8 max-w-5xl mx-auto mt-8 flex flex-col gap-10">
        {/* 01 — Feel */}
        <section className="grid md:grid-cols-2 gap-10 items-center fade-up">
          <div>
            <div className="smallcaps opacity-45">01 — Feel</div>
            <h1 className="serif text-4xl sm:text-5xl font-medium tracking-tight leading-[1.05] mt-3">Keys that feel<br /><em className="font-light">as good as</em> they sound.</h1>
            <p className="text-sm opacity-55 mt-4 max-w-sm leading-relaxed">A little sound studio for your keyboard. Choose a feel and type on this page.</p>

            <div className="flex flex-wrap gap-2 mt-7">
              {FEELS.map(f => (
                <button key={f.key} onClick={() => pickFeel(f.key)} className={`press px-4 py-2.5 text-sm font-semibold ${feel === f.key && !customName ? 'pill-dark' : 'pill-soft'}`}>
                  {f.label}
                </button>
              ))}
            </div>
            <p className="text-xs opacity-45 mt-2 italic serif">{FEELS.find(f => f.key === feel)?.desc}{customName ? ' — your custom sound is playing' : ''}</p>
            <p className="feel-mix-hint">Choosing a feel applies its suggested mix.</p>

            <div className="mt-7 flex flex-col gap-4 max-w-sm">
              <details className="fine-volume">
                <summary><span>Fine-tune volume</span><span>{Math.round(volume * 100)}% <i aria-hidden="true">⌄</i></span></summary>
                <div className="fine-volume-control">{slider('Volume', volume, 0, 1, 0.01, setVolume, v => Math.round(v * 100) + '%')}</div>
              </details>
              {slider('Depth', thock, 0, 1, 0.01, setThock, v => Math.round(v * 100) + '%')}
              {slider('Pitch', pitch, 0.5, 2, 0.01, setPitch, v => v.toFixed(2) + 'x')}
              {slider('Room', reverb, 0, 1, 0.01, setReverb, v => Math.round(v * 100) + '%')}
              <button type="button" className="restore-mix press" onClick={() => applyFeelMix(feel)}>
                Restore {FEELS.find(f => f.key === feel)?.label ?? 'feel'} mix <span aria-hidden="true">↺</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-2 mt-7">
              <button onClick={() => { setListening(v => !v); ui('click'); }} className={`press px-4 py-2.5 text-sm font-semibold ${listening ? 'pill-dark' : 'pill-soft'}`}>
                {listening ? 'Listening' : 'Paused'}
              </button>
              <button onClick={() => { setSafe(v => !v); ui('tick'); }} className={`press px-4 py-2.5 text-sm font-semibold ${safe ? 'pill-dark' : 'pill-soft'}`}>
                Safe sound {safe ? 'on' : 'off'}
              </button>
              <button onClick={() => { setAmbient(a => a === 'rain' ? null : 'rain'); ui('tick'); }} className={`press px-4 py-2.5 text-sm font-semibold ${ambient === 'rain' ? 'pill-dark' : 'pill-soft'}`}>
                Rain {ambient === 'rain' ? 'on' : 'off'}
              </button>
            </div>
          </div>

          <div className="sound-focus">
            <div className="sound-focus-dial"><Dial pulse={pulse} value={volume} onChange={setDialVolume} accent={PALETTES.find(p => p.id === palette)?.accent ?? PALETTES[0].accent} night={palette === 'night'} feel={feel} /></div>
            <button type="button" className="sound-focus-mute press" aria-label={volume === 0 ? 'Unmute sound' : 'Mute sound'} aria-pressed={volume === 0} onClick={toggleMute}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 10v4h3l4 3V7l-4 3H4Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />{volume === 0 ? <path d="m15 10 4 4m0-4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /> : <path d="M15 9c1.6 1.5 1.6 4.5 0 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />}</svg>
              {volume === 0 ? 'Unmute' : 'Mute'}
            </button>
            <div className="sound-focus-card">
              <div className="sound-focus-top">
                <span className="sound-focus-label">YOUR SOUND</span>
                <span className="sound-focus-state"><i aria-hidden="true" />{audioError ? <a href="#sound-help">Sound needs help</a> : !listening ? 'Paused' : volume === 0 ? 'Muted' : unlocked ? 'Audio enabled' : 'Ready to enable'}</span>
              </div>
              <div className="sound-focus-name serif">{customName ?? sound.name}</div>
              <p className="sound-focus-desc">{customName ? 'Your own sound, on every key.' : sound.desc}</p>
              <div className="sound-focus-bottom">
                <span className="sound-focus-feel"><span aria-hidden="true" style={{ background: customName ? 'var(--accent)' : sound.color }} />{customName ? 'Custom sound' : sound.feel}</span>
                <div className="sound-focus-actions">
                  <a className="sound-focus-browse" href="#sound-collection">Explore sounds <span aria-hidden="true">↗</span></a>
                  <button type="button" className="sound-focus-listen press" onClick={() => { if (customName) void previewCustom(); else void preview(sound.id); }} aria-label={`Listen to ${customName ?? sound.name}`}>
                    {previewing === (customName ? '__custom__' : sound.id)
                      ? <><span className="preview-signal" aria-hidden="true"><i /><i /><i /></span> Playing…</>
                      : <><span aria-hidden="true">▶</span> Listen</>}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="rule" />

        {/* 02 — Try it */}
        <section className="fade-up">
          <div className="flex items-baseline gap-3 mb-5">
            <div>
              <div className="smallcaps opacity-45">02 — Try it</div>
              <PixelHeading text="See every keystroke" className="serif text-2xl font-medium mt-1" />
            </div>
          </div>
          <KeyboardVisualizer active={activeKeys} onPress={pressVisualKey} onRelease={releaseVisualKey} palette={palette} accent={PALETTES.find(p => p.id === palette)?.accent ?? PALETTES[0].accent} />

        </section>

        <div className="rule" />

        {/* 03 — Sounds */}
        <section id="sound-collection" className="fade-up">
          <div className="collection-heading">
            <div><div className="smallcaps opacity-45">03 — Sounds</div><PixelHeading text="The collection" className="serif text-2xl font-medium mt-1" /></div>
            <div className="collection-tabs" role="group" aria-label="Sound categories">
              {CATEGORIES.map(category => <button key={category} onClick={() => { setFilter(category); ui('tick'); }} aria-pressed={filter === category} className={`press px-3 py-1.5 text-xs font-semibold ${filter === category ? 'pill-dark' : 'pill-soft'}`}>{category}</button>)}
            </div>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {shown.slice(0, collectionLimit).map(s => {
              const active = soundId === s.id && !customName;
              return (
                <article key={s.id} className="card p-4 flex flex-col gap-2" style={active ? { outline: '2px solid var(--accent)', outlineOffset: -2 } : undefined}>
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ background: s.color }} />
                    <h3 className="serif font-semibold text-[15px]">{s.name}</h3>

                  </div>
                  <p className="text-xs opacity-55 leading-relaxed">{s.desc}</p>
                  <div className="flex items-center gap-2 mt-auto pt-1">
                    <span className="text-[11px] font-semibold opacity-45">{s.feel}</span>
                    <div className="ml-auto flex gap-1.5">
                      <button onClick={() => preview(s.id)} className="press pill-soft px-3 py-1.5 text-xs font-semibold">{previewing === s.id ? 'Playing…' : 'Listen'}</button>
                      <button onClick={() => pickSound(s.id)} className={`press px-3 py-1.5 text-xs font-semibold ${active ? 'pill-dark' : 'pill-soft'}`}>{active ? 'Active' : 'Use'}</button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {collectionLimit < shown.length && <button type="button" onClick={() => setCollectionLimit(n => n + 6)} className="press pill-soft collection-more">Show more</button>}
        </section>

        <div className="rule" data-desktop-hide />

        {/* 04 — Your sound */}
        <section className="fade-up" data-desktop-hide>
          <div className="smallcaps opacity-45">04 — Your sound</div>
          <PixelHeading text="Bring your own" className="serif text-2xl font-medium mt-1" />
          <p className="text-sm opacity-55 mt-2 max-w-md leading-relaxed">Choose a short audio clip for your keystrokes. No sign-up; your file stays on your device.</p>
          <div
            className={`dropzone mt-5 p-10 text-center cursor-pointer ${dragging ? 'drag' : ''}`}
            onClick={() => fileRef.current?.click()}
            onDragOver={e => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={e => { e.preventDefault(); setDragging(false); void handleFile(e.dataTransfer.files?.[0]); }}
            role="button" aria-label="Upload your sound" tabIndex={0}
            onKeyDown={e => { if (e.key === 'Enter') fileRef.current?.click(); }}
          >
            <div className="serif text-2xl mb-2" aria-hidden>♪</div>
            <div className="font-semibold text-sm">{customName ? `Now playing: ${customName}` : 'Drop an audio file here, or click to browse'}</div>
            <div className="text-xs opacity-45 mt-1">MP3 · WAV · OGG · M4A (browser support varies) · Up to 5 MB and 5 seconds</div>
          </div>
          <input ref={fileRef} type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac" className="hidden" onChange={e => { void handleFile(e.target.files?.[0]); e.target.value = ''; }} />
          {customError && <p role="alert" className="text-xs font-semibold mt-2" style={{ color: 'var(--vermilion)' }}>{customError}</p>}
          {customName && (
            <div className="flex gap-2 mt-3">
              <button onClick={() => { void previewCustom(); }} className="press pill-soft px-4 py-2 text-xs font-semibold">Listen again</button>
              <button onClick={() => { uploadGeneration.current++; customFile.current = null; setCustomError(''); stopPreview(); engine.clearCustom(); setCustomName(null); ui('tick'); }} className="press pill-soft px-4 py-2 text-xs font-semibold">Remove</button>
            </div>
          )}
        </section>

        <div className="rule" data-desktop-hide />

        {/* 05 — Everywhere */}
        <section className="fade-up" data-desktop-hide>
          <div className="smallcaps opacity-45">05 — Everywhere</div>
          <PixelHeading text="Sound, on your whole computer" className="serif text-2xl font-medium mt-1" />
          <p className="text-sm opacity-55 mt-2 max-w-md leading-relaxed">A page in a browser can only hear keys while it is focused — a rule that keeps you safe, and one we respect. The free Sound Lab app carries the same feels to every app and website on your machine.</p>
          <ol className="everywhere-steps mt-5">
            <li>
              <span className="everywhere-num" aria-hidden="true">1</span>
              <div><strong className="font-semibold">Download</strong><span className="opacity-55"> — installers for Mac, Windows and Linux on the Releases page.</span></div>
            </li>
            <li>
              <span className="everywhere-num" aria-hidden="true">2</span>
              <div><strong className="font-semibold">Allow once</strong><span className="opacity-55"> — your system asks before any app may listen to keys. Approve, restart the app, done.</span></div>
            </li>
            <li>
              <span className="everywhere-num" aria-hidden="true">3</span>
              <div><strong className="font-semibold">Type anywhere</strong><span className="opacity-55"> — pick a feel; it plays in every window until you quit the app.</span></div>
            </li>
          </ol>
          <div className="flex flex-wrap items-center gap-3 mt-5">
            <a className="press pill-dark px-5 py-2.5 text-xs font-semibold" href="https://github.com/Pranav6862/mechanical-keyboard-sound-lab/releases/latest" target="_blank" rel="noopener noreferrer">Get the desktop app <span aria-hidden="true">↗</span></a>
            <a className="press pill-soft px-5 py-2.5 text-xs font-semibold" href="https://github.com/Pranav6862/mechanical-keyboard-sound-lab/blob/main/docs/USER-GUIDE.md" target="_blank" rel="noopener noreferrer">Read the guide</a>
          </div>
          <p className="text-xs opacity-45 mt-4 max-w-md leading-relaxed">Keys are read in memory and forgotten instantly — never logged, stored or sent. The app has no network access, and its full source is public.</p>
        </section>

        <div className="rule" data-desktop-hide />


      </main>

      <footer className="max-w-5xl mx-auto px-5 sm:px-8 mt-14">
        <div className="rule mb-4" />
        <details className="sound-help" id="sound-help" ref={soundHelpRef} data-desktop-hide>
          <summary>Sound help <span aria-hidden="true">⌄</span></summary>
          <div className="sound-help-content">
            <p>If sound isn’t playing, test it or try the alternate audio mode.</p>
            <div className="audio-actions">
              {alternateAudio
                ? <button type="button" onClick={useStandardAudio} className="press alternate-test">Use standard audio</button>
                : <button type="button" onClick={() => { void enableAlternate(); }} className="press alternate-test">Try alternate audio</button>}
              <button type="button" onClick={() => { void testSound(); }} className="press audio-test">{unlocked ? 'Test sound' : 'Enable & test sound'} <span aria-hidden="true">↗</span></button>
            </div>
            {(audioError || testNotice || volume === 0) && <div className="sound-help-status" role="status">
              <span>{audioError || (volume === 0 ? 'Volume is muted. Turn up the volume to hear key sounds. ' : '') + testNotice}</span>
              {!alternateAudio && <button type="button" className="audio-restart" onClick={restartStandardAudio}>Restart standard audio ↺</button>}
            </div>}
          </div>
        </details>
        <div className="footer-line">
          <span className="serif italic footer-note">Sound Lab — instant, tactile keyboard sounds</span>
          <span className="footer-tagline">Made for slow mornings and fast typing</span>
        </div>
      </footer>
    </div>
  );
}
