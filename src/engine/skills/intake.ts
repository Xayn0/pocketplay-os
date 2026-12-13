import type { ToyCategory } from '../../types/os';

/** Suggestion chips shown under the prompt box, per category. */

export interface IntakeChip {
  id: string;
  label: string;
  emoji: string;
  /** Text appended to the user's prompt when the chip is tapped. */
  promptFragment: string;
}

const COMMON_CHIPS: IntakeChip[] = [
  { id: 'zen', label: 'Zen Mode', emoji: '🧘', promptFragment: 'add Zen mode' },
  { id: 'turbo', label: 'Turbo Mode', emoji: '⚡', promptFragment: 'add Turbo mode' },
  { id: 'top-controls', label: 'Top Controls', emoji: '⬆️', promptFragment: 'move buttons to top' },
  { id: 'side-controls', label: 'Side Controls', emoji: '➡️', promptFragment: 'floating controls on the right side' },
  { id: 'light', label: 'Light Mode', emoji: '☀️', promptFragment: 'switch to light mode' },
  { id: 'neon', label: 'Neon Palette', emoji: '💡', promptFragment: 'neon colors' },
  { id: 'emerald', label: 'Emerald Theme', emoji: '💚', promptFragment: 'emerald green theme' },
  { id: 'party', label: 'Party Mode', emoji: '🎉', promptFragment: 'add Party mode' },
  { id: 'haptics', label: 'Haptics + SFX', emoji: '📳', promptFragment: 'with haptics and sound effects' },
];

const CATEGORY_CHIPS: Partial<Record<ToyCategory, IntakeChip[]>> = {
  game: [
    { id: 'speed-2x', label: '2× Speed', emoji: '⏩', promptFragment: '2x speed' },
    { id: 'low-gravity', label: 'Low Gravity', emoji: '🪶', promptFragment: 'low gravity' },
    { id: 'powerups', label: 'Power-ups', emoji: '🛡️', promptFragment: 'add powerups' },
    { id: 'hard', label: 'Hard Mode', emoji: '💀', promptFragment: 'add Hard mode' },
    { id: 'mashup-shooter', label: '+ Shooting', emoji: '🔫', promptFragment: 'plus shooter mechanics' },
  ],
  physics: [
    { id: 'low-gravity', label: 'Low Gravity', emoji: '🪶', promptFragment: 'low gravity' },
    { id: 'slow-mo', label: 'Slow-Mo', emoji: '🐢', promptFragment: 'add Slow-Mo mode' },
    { id: 'orbit', label: 'Orbits', emoji: '🪐', promptFragment: 'with orbiting planets' },
    { id: 'robots', label: 'Robot Walkers', emoji: '🤖', promptFragment: 'with spring robot walkers' },
  ],
  music: [
    { id: 'drums', label: 'Drum Kit', emoji: '🥁', promptFragment: 'drum machine' },
    { id: 'piano', label: 'Piano Keys', emoji: '🎹', promptFragment: 'piano keyboard' },
    { id: 'night', label: 'Night Mode', emoji: '🌙', promptFragment: 'add Night mode' },
  ],
  art: [
    { id: 'mandala', label: 'Mandala', emoji: '🌸', promptFragment: 'mandala symmetry brush' },
    { id: 'pixel', label: 'Pixel Art', emoji: '👾', promptFragment: 'pixel art grid' },
    { id: 'glow', label: 'Glow Trails', emoji: '✨', promptFragment: 'glowing fluid trails' },
  ],
  utility: [
    { id: 'study', label: 'Study Mode', emoji: '📚', promptFragment: 'add Study mode' },
    { id: 'streaks', label: 'Streaks', emoji: '🔥', promptFragment: 'track daily streaks' },
    { id: 'minimal', label: 'Minimal UI', emoji: '🫧', promptFragment: 'minimal controls' },
  ],
  'ai-sim': [
    { id: 'robots', label: 'Robot Walkers', emoji: '🤖', promptFragment: 'with spring robot walkers' },
    { id: 'low-gravity', label: 'Low Gravity', emoji: '🪶', promptFragment: 'low gravity' },
  ],
};

/**
 * Quick modifier chips for non-technical users; category chips come first.
 */
export function getGuidedIntakeChips(category?: ToyCategory): IntakeChip[] {
  const specific = category ? CATEGORY_CHIPS[category] ?? [] : CATEGORY_CHIPS.game ?? [];
  const seen = new Set<string>();
  return [...specific, ...COMMON_CHIPS].filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true)));
}
