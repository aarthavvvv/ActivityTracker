import type { Status } from './logic';

export const C = {
  bg: '#000000',
  card: '#0E0E10',
  card2: '#17171A',
  border: '#1D1D21',
  text: '#F5F5F7',
  muted: '#7C7C85',
  faint: '#3F3F46',
  accent: '#C9F76B',
  onAccent: '#0A0A0A',
  red: '#FF5A7A',
  green: '#6BE38A',
  blue: '#6FA8FF',
};

/** Two-stop gradients used instead of flat highlight colours. */
export const G = {
  accent: ['#E8FF8A', '#7FDB5A'] as const,
  over: ['#9AD8FF', '#4A6CFF'] as const,
  met: ['#D2FA7A', '#38C773'] as const,
  under: ['#FF9A7A', '#F0306A'] as const,
  none: ['#26262B', '#26262B'] as const,
  card: ['#141417', '#0B0B0D'] as const,
};

export const STATUS_G: Record<Status, readonly [string, string]> = { over: G.over, met: G.met, under: G.under, none: G.none };
export const STATUS_COLOR: Record<Status, string> = { over: C.blue, met: C.green, under: C.red, none: C.faint };

export const PALETTE = ['#B79CFF', '#7DE39A', '#78B4FF', '#FF8AC6', '#FFC46B', '#6EF0DA', '#FF9F5A', '#FF7A8A', '#D59BFF', '#F5E56B'];

export const ICONS = [
  'weather-night', 'dumbbell', 'code-tags', 'coffee', 'book-open-variant', 'run', 'bike', 'music',
  'guitar-acoustic', 'briefcase', 'laptop', 'brush', 'meditation', 'gamepad-variant', 'account-group',
  'food', 'heart-pulse', 'translate', 'cash', 'pencil-ruler', 'basketball', 'bed',
];

export const tint = (hex: string, alpha = 0.16) => hex + Math.round(alpha * 255).toString(16).padStart(2, '0');

/** Lighter version of a colour, for the first stop of an activity gradient. */
export function lighten(hex: string, amt = 0.35): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * amt);
  const r = mix((n >> 16) & 255), g = mix((n >> 8) & 255), b = mix(n & 255);
  return '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('');
}
export const grad = (hex: string) => [lighten(hex), hex] as const;

function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (sh: number) => Math.round(((pa >> sh) & 255) + (((pb >> sh) & 255) - ((pa >> sh) & 255)) * t);
  return '#' + [16, 8, 0].map((sh) => ch(sh).toString(16).padStart(2, '0')).join('');
}
function scale(stops: string[], t: number): string {
  const x = Math.max(0, Math.min(1, t)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  return mix(stops[i], stops[i + 1], x - i);
}
/** Productivity scale: red (little done) -> orange -> yellow (all done). */
export const heatColor = (t: number) => scale(['#E8264F', '#FF7A2F', '#FFE24A'], t);
/** NONPROD gets its own violet scale so it never reads as productive. */
export const nonprodColor = (t: number) => scale(['#2B2140', '#7B4FD6', '#C9A2FF'], t);
export const HEAT_EMPTY = '#141417';
