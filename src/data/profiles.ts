export type Role = 'alpha' | 'space' | 'enter' | 'backspace' | 'modifier' | 'number';

export interface SoundProfile {
  id: string;
  name: string;
  feel: string;
  feelKey: FeelKey;
  baseFreq: number;
  decay: number;
  filterFreq: number;
  click: number;
  thock: number;
  upFreq: number;
  color: string;
  desc: string;
  safe: boolean;
  inspired?: boolean;
  bank?: string;
  voice?: 'creamy' | 'thock' | 'clack' | 'click' | 'low';
}

export type FeelKey = 'soft' | 'linear' | 'tactile' | 'clicky' | 'thocky' | 'silent';

export const FEELS: { key: FeelKey; label: string; desc: string }[] = [
  { key: 'soft', label: 'Soft', desc: 'Light, cushioned press' },
  { key: 'linear', label: 'Linear', desc: 'Smooth, even travel' },
  { key: 'tactile', label: 'Tactile', desc: 'Clear bump you can feel' },
  { key: 'clicky', label: 'Clicky', desc: 'Bright, crisp snap' },
  { key: 'thocky', label: 'Thocky', desc: 'Deep, solid bottom-out' },
  { key: 'silent', label: 'Silent', desc: 'Muted, library-quiet' },
];

export const SOUNDS: SoundProfile[] = [
  // Original preset names loosely inspired by the article's sound descriptions.
  // Playback uses CC0 recordings, not exact replicas of those specific keyboards.
  { id: 'porcelain-cream', name: 'Porcelain Cream', feel: 'Creamy', feelKey: 'linear', baseFreq: 245, decay: .105, filterFreq: 2050, click: .18, thock: .72, upFreq: 720, color: '#CABDAD', desc: 'Smooth, rounded taps with a soft, full body.', safe: true, inspired: true, voice: 'creamy' },
  { id: 'cloud-linear', name: 'Cloud Linear', feel: 'Linear', feelKey: 'linear', baseFreq: 295, decay: .09, filterFreq: 2600, click: .25, thock: .55, upFreq: 800, color: '#B7C8D0', desc: 'Airy, even presses with a light, springy edge.', safe: true, inspired: true, voice: 'creamy' },
  { id: 'quick-clack', name: 'Quick Clack', feel: 'Clacky', feelKey: 'tactile', baseFreq: 410, decay: .063, filterFreq: 3900, click: .65, thock: .38, upFreq: 980, color: '#A4A9BC', desc: 'A crisp, compact tap with a restrained snap.', safe: false, inspired: true, voice: 'clack' },
  { id: 'silk-bump', name: 'Silk Bump', feel: 'Creamy / clicky', feelKey: 'tactile', baseFreq: 315, decay: .082, filterFreq: 2850, click: .43, thock: .58, upFreq: 860, color: '#B5C9B7', desc: 'A smooth landing with a delicate tactile tick.', safe: true, inspired: true, voice: 'click' },
  { id: 'soft-voltage', name: 'Soft Voltage', feel: 'Thock / clack', feelKey: 'thocky', baseFreq: 205, decay: .095, filterFreq: 2550, click: .48, thock: .78, upFreq: 710, color: '#A4B4BF', desc: 'Low, cushioned body with a clear top note.', safe: true, inspired: true, voice: 'thock' },
  { id: 'feather-tap', name: 'Feather Tap', feel: 'Low profile', feelKey: 'soft', baseFreq: 385, decay: .047, filterFreq: 3300, click: .48, thock: .28, upFreq: 1060, color: '#CFD2CB', desc: 'Short travel, light taps and a quick return.', safe: true, inspired: true, voice: 'low' },
  { id: 'velour-strike', name: 'Velour Strike', feel: 'Creamy', feelKey: 'linear', baseFreq: 265, decay: .085, filterFreq: 2200, click: .25, thock: .66, upFreq: 760, color: '#C5B9CF', desc: 'A smooth, dense press with a clean release.', safe: true, inspired: true, voice: 'creamy' },
  { id: 'deep-cushion', name: 'Deep Cushion', feel: 'Creamy / thocky', feelKey: 'thocky', baseFreq: 165, decay: .13, filterFreq: 1500, click: .16, thock: .95, upFreq: 490, color: '#9DAEAA', desc: 'A fuller, deeper landing with a soft tail.', safe: true, inspired: true, voice: 'thock' },
  // Safe & fine — gentle, warm, never harsh
  { id: 'cocoa-rain', name: 'Cocoa Rain', feel: 'Creamy / rainy', feelKey: 'thocky', baseFreq: 175, decay: .12, filterFreq: 1450, click: .18, thock: .92, upFreq: 500, color: '#8FA8B8', desc: 'Gasket-style rainy thock — deep, cushioned, clay-soft.', safe: true, voice: 'thock', bank: 'rainy' },
  { id: 'cedar', name: 'Cedar Thock', feel: 'Thocky', feelKey: 'thocky', baseFreq: 180, decay: 0.11, filterFreq: 1400, click: 0.25, thock: 0.9, upFreq: 520, color: '#8BA99B', desc: 'Warm wood body, soft landing.', safe: true },
  { id: 'hinoki', name: 'Hinoki Silk', feel: 'Linear', feelKey: 'linear', baseFreq: 240, decay: 0.09, filterFreq: 2200, click: 0.15, thock: 0.6, upFreq: 640, color: '#C9A86A', desc: 'Silky travel, clean return.', safe: true },
  { id: 'alabaster', name: 'Alabaster Quiet', feel: 'Silent', feelKey: 'silent', baseFreq: 150, decay: 0.13, filterFreq: 900, click: 0.05, thock: 0.75, upFreq: 420, color: '#B9BDB8', desc: 'Muted and calm.', safe: true },
  { id: 'rain', name: 'Rain on Wood', feel: 'Soft', feelKey: 'soft', baseFreq: 200, decay: 0.1, filterFreq: 1600, click: 0.2, thock: 0.7, upFreq: 560, color: '#7FA3A0', desc: 'Gentle, dampened taps.', safe: true },
  { id: 'ceramic', name: 'Ceramic Tap', feel: 'Tactile', feelKey: 'tactile', baseFreq: 380, decay: 0.07, filterFreq: 4200, click: 0.7, thock: 0.4, upFreq: 980, color: '#A8B5C4', desc: 'Clean porcelain click.', safe: true },
  { id: 'moon', name: 'Moonlight Soft', feel: 'Soft', feelKey: 'soft', baseFreq: 170, decay: 0.12, filterFreq: 1200, click: 0.1, thock: 0.8, upFreq: 480, color: '#9DB8A6', desc: 'Feather-light and fine.', safe: true },
  { id: 'velvet', name: 'Velvet Press', feel: 'Silent', feelKey: 'silent', baseFreq: 140, decay: 0.14, filterFreq: 800, click: 0.03, thock: 0.85, upFreq: 380, color: '#C4B5A5', desc: 'Almost felt, barely heard.', safe: true },
  { id: 'bamboo', name: 'Bamboo Hollow', feel: 'Thocky', feelKey: 'thocky', baseFreq: 210, decay: 0.1, filterFreq: 1700, click: 0.3, thock: 0.85, upFreq: 580, color: '#A3B18A', desc: 'Hollow, woody resonance.', safe: true },
  { id: 'paper', name: 'Paper Light', feel: 'Soft', feelKey: 'soft', baseFreq: 260, decay: 0.08, filterFreq: 2400, click: 0.18, thock: 0.5, upFreq: 700, color: '#D6CFC2', desc: 'Dry, papery whisper.', safe: true },
  { id: 'river', name: 'River Stone', feel: 'Linear', feelKey: 'linear', baseFreq: 220, decay: 0.09, filterFreq: 2000, click: 0.22, thock: 0.65, upFreq: 600, color: '#94A8B8', desc: 'Smooth, water-worn glide.', safe: true },
  { id: 'cloud', name: 'Cloud Cushion', feel: 'Soft', feelKey: 'soft', baseFreq: 160, decay: 0.13, filterFreq: 1000, click: 0.08, thock: 0.9, upFreq: 440, color: '#B8C4CE', desc: 'Deep cushion, zero edge.', safe: true },
  { id: 'ember', name: 'Ember Warm', feel: 'Tactile', feelKey: 'tactile', baseFreq: 300, decay: 0.08, filterFreq: 3000, click: 0.5, thock: 0.55, upFreq: 800, color: '#C67B5C', desc: 'Warm bump, gentle glow.', safe: true },
  // Brighter — more character
  { id: 'sprint', name: 'Sprint Tactile', feel: 'Tactile', feelKey: 'tactile', baseFreq: 320, decay: 0.06, filterFreq: 3800, click: 0.85, thock: 0.35, upFreq: 880, color: '#6B7FA3', desc: 'Fast bump, bright edge.', safe: false },
  { id: 'brass', name: 'Brass Clack', feel: 'Clicky', feelKey: 'clicky', baseFreq: 420, decay: 0.055, filterFreq: 5200, click: 1, thock: 0.2, upFreq: 1100, color: '#B08D57', desc: 'Metallic snap, vintage.', safe: false },
  { id: 'pixel', name: 'Pixel Blip', feel: 'Clicky', feelKey: 'clicky', baseFreq: 660, decay: 0.045, filterFreq: 6000, click: 0.9, thock: 0.1, upFreq: 1320, color: '#C73E2E', desc: 'Retro square-wave charm.', safe: false },
  { id: 'stone', name: 'Stone Click', feel: 'Clicky', feelKey: 'clicky', baseFreq: 480, decay: 0.05, filterFreq: 4800, click: 0.95, thock: 0.25, upFreq: 1200, color: '#8D8D93', desc: 'Hard, mineral snap.', safe: false },
  { id: 'spark', name: 'Spark Bright', feel: 'Tactile', feelKey: 'tactile', baseFreq: 360, decay: 0.055, filterFreq: 4400, click: 0.8, thock: 0.3, upFreq: 950, color: '#D9A441', desc: 'Lively, forward and clear.', safe: false },
  { id: 'typewriter', name: 'Typewriter Ink', feel: 'Clicky', feelKey: 'clicky', baseFreq: 390, decay: 0.06, filterFreq: 4600, click: 0.9, thock: 0.3, upFreq: 1050, color: '#6B5B4F', desc: 'Ink-dark, mechanical clack.', safe: false },
];

export function roleForCode(code: string): Role {
  if (code === 'Space') return 'space';
  if (code === 'Enter' || code === 'NumpadEnter') return 'enter';
  if (code === 'Backspace') return 'backspace';
  if (/^(Shift|Control|Alt|Meta|CapsLock|Tab)/.test(code)) return 'modifier';
  if (/^(Digit|Numpad)/.test(code)) return 'number';
  return 'alpha';
}
