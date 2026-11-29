import type { Role, SoundProfile } from '../data/profiles';

type Bank = 'smooth' | 'tactile' | 'deep' | 'crisp' | 'rainy';
const base = import.meta.env.BASE_URL ?? '/';
export const DIAL_SAMPLE_PATH = `${base}sounds/dial/detent.wav`;
const assets: Record<Bank, { down: number[]; up: number[] }> = {
  smooth: { down: [1,2,3,4,5,6], up: [1,2,3,4] },
  tactile: { down: [1,2,4,11,14,17], up: [1,4,10,11] },
  deep: { down: [1,3,4,6], up: [1,3,4,6] },
  rainy: { down: [1,2,3,4], up: [1,2,3] },
  crisp: { down: [1,2,3], up: [1,4,7] },
};
export function bankFor(p: SoundProfile): Bank {
  if (p.bank === 'rainy') return 'rainy';
  if (p.voice === 'thock' || p.feelKey === 'thocky') return 'deep';
  if (p.feelKey === 'clicky') return 'crisp';
  if (p.voice === 'clack' || p.voice === 'click' || p.feelKey === 'tactile') return 'tactile';
  return 'smooth';
}
export function sampleRateFor(p: SoundProfile, role: Role): number {
  const roleRate: Record<Role, number> = { alpha: 1, space: .88, enter: .93, backspace: .96, modifier: 1.05, number: 1.02 };
  const character = Math.max(.91, Math.min(1.09, Math.pow(p.baseFreq / 250, .12)));
  return roleRate[role] * character;
}
function url(bank: Bank, down: boolean, number: number) {
  return `${base}sounds/${bank}/${down ? 'down' : 'up'}-${String(number).padStart(2,'0')}.wav`;
}
const files = (Object.keys(assets) as Bank[]).flatMap(bank => [
  ...assets[bank].down.map(n => url(bank,true,n)), ...assets[bank].up.map(n => url(bank,false,n)),
]).concat(DIAL_SAMPLE_PATH);
const byteCache = new Map<string, ArrayBuffer>();
const audioCache = new Map<string, AudioBuffer>();
export function dialSample(): AudioBuffer | undefined { return audioCache.get(DIAL_SAMPLE_PATH); }
let fetchPromise: Promise<void> | undefined;
let decodePromise: Promise<void> | undefined;
const lastChoice = new Map<string, number>();

/** Warm the browser cache before sound is enabled; files are short local CC0 clips. */
export function prefetchSamples(): Promise<void> {
  if (!fetchPromise) fetchPromise = Promise.all(files.map(async path => {
    const res = await fetch(path);
    if (!res.ok) throw new Error(`Unable to load ${path}`);
    byteCache.set(path, await res.arrayBuffer());
  })).then(() => undefined).catch(() => { fetchPromise = undefined; });
  return fetchPromise;
}
export function decodeSamples(ctx: AudioContext): Promise<void> {
  if (!decodePromise) decodePromise = prefetchSamples().then(async () => {
    await Promise.all([...byteCache].map(async ([path, bytes]) => {
      if (!audioCache.has(path)) audioCache.set(path, await ctx.decodeAudioData(bytes.slice(0)));
    }));
  }).catch(() => { decodePromise = undefined; });
  return decodePromise;
}
/** Pick a different take on consecutive presses, with no network in the key handler. */
export function chooseSample(p: SoundProfile, down: boolean) {
  const bank = bankFor(p), key = `${bank}-${down}`;
  const choices = assets[bank][down ? 'down' : 'up'];
  let pick = Math.floor(Math.random() * choices.length);
  if (choices.length > 1 && pick === lastChoice.get(key)) pick = (pick + 1 + Math.floor(Math.random() * (choices.length - 1))) % choices.length;
  lastChoice.set(key, pick);
  const path = url(bank,down,choices[pick]);
  return { path, buffer: audioCache.get(path) };
}
