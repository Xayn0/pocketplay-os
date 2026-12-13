import { ARCADE_JS } from '../iframe-runtime';
import type { ToyBlueprint } from '../blueprint';
import { type ArchetypeParts, btn } from './parts';
import type { ArcadeMechanic } from '../skills';

const MECHANIC_HINT: Record<ArcadeMechanic, string> = {
  flappy: 'Tap / Space to flap',
  slingshot: 'Drag back & release to sling',
  dodger: 'Slide or ←/→ to dodge',
  'brick-breaker': 'Slide the paddle · tap to launch',
  snake: 'Swipe or arrow keys to steer',
  shooter: 'Auto-fire · slide to aim',
  'gravity-flip': 'Tap / F flips gravity',
  obstacles: 'Avoid the rocks',
};

export function arcadeParts(bp: ToyBlueprint): ArchetypeParts {
  const mechanics = bp.mechanics.length ? bp.mechanics : (['dodger'] as ArcadeMechanic[]);
  const primary = mechanics[0];
  const hint = mechanics.map((m) => MECHANIC_HINT[m]).filter((h, i, a) => a.indexOf(h) === i).join(' · ');
  const controls = [
    btn('pause', '⏯', 'Pause', 'primary'),
    btn('restart', '↻', 'Restart'),
    mechanics.includes('gravity-flip') ? btn('flip', '🔃', 'Flip') : '',
    primary === 'snake'
      ? btn('left', '◀', 'Left') + btn('up', '▲', 'Up') + btn('down', '▼', 'Down') + btn('right', '▶', 'Right')
      : '',
    btn('sound', '🔊', 'Sound'),
  ].join('');
  return {
    css: '',
    stage: '<canvas id="pp-canvas" role="img" aria-label="Game canvas"></canvas>',
    controls,
    script: ARCADE_JS,
    cfg: { game: { primary, mechanics, powerups: bp.powerups, hint } },
  };
}
