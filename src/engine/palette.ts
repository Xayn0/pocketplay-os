import { PRESET_PALETTES, type ThemePalette } from '../types/os';
import type { ToyArchetype } from './skills';

/** Palette math: preset lookup, light/dark variants and hint resolution. */

function hexToRgb(hex: string): [number, number, number] | undefined {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}/i.test(h)) return undefined;
  const n = parseInt(h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a: string, b: string, t: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  if (!ca || !cb) return a;
  const out = ca.map((v, i) => Math.round(v + (cb[i] - v) * t));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function preset(id: string): ThemePalette {
  return { ...(PRESET_PALETTES.find((p) => p.id === id) ?? PRESET_PALETTES[0]) };
}

function toLightVariant(p: ThemePalette): ThemePalette {
  return {
    id: `${p.id}-light`,
    name: `${p.name} Light`,
    primary: mix(p.primary, '#000000', 0.28),
    secondary: mix(p.secondary, '#000000', 0.25),
    bg: mix(p.primary, '#ffffff', 0.94),
    surface: '#ffffff',
    text: mix(p.primary, '#0b1020', 0.88),
    mode: 'light',
  };
}

function toDarkVariant(p: ThemePalette): ThemePalette {
  return {
    id: `${p.id}-dark`,
    name: `${p.name} Dark`,
    primary: mix(p.primary, '#ffffff', 0.2),
    secondary: mix(p.secondary, '#ffffff', 0.2),
    bg: mix(p.primary, '#05070f', 0.92),
    surface: mix(p.primary, '#0d1222', 0.86),
    text: '#f8fafc',
    mode: 'dark',
  };
}

/**
 * Resolves palette hints ("emerald", "light mode", "pink light mode") on top
 * of the current palette.
 */
export function resolvePalette(
  hint: string | undefined,
  modeHint: 'dark' | 'light' | undefined,
  current: ThemePalette,
): ThemePalette {
  let base = hint ? preset(hint) : { ...current };
  if (modeHint && base.mode !== modeHint) {
    if (modeHint === 'light') base = hint && hint !== 'paper-daylight' ? toLightVariant(base) : preset('paper-daylight');
    else base = hint ? toDarkVariant(base) : preset('midnight-neon');
  }
  return base;
}

export const DEFAULT_PALETTE: Record<ToyArchetype, string> = {
  arcade: 'midnight-neon',
  puzzle: 'midnight-neon',
  physics: 'cyber-cobalt',
  music: 'vapor-orchid',
  art: 'solar-ember',
  timer: 'emerald-pulse',
  converter: 'cyber-cobalt',
  study: 'paper-daylight',
};
