import { PHYSICS_JS } from '../iframe-runtime';
import type { ToyBlueprint } from '../blueprint';
import { clamp, round2 } from '../util';
import { type ArchetypeParts, btn, slider } from './parts';

export function physicsParts(bp: ToyBlueprint): ArchetypeParts {
  const subject = bp.physicsSubject ?? 'gravity';
  const controls = [
    btn('pause', '⏯', 'Pause', 'primary'),
    btn('spawn', '＋', 'Spawn'),
    subject === 'orbit' ? btn('well', '🕳️', 'Well') : '',
    btn('trails', '〰️', 'Trails', 'on'),
    btn('clear', '🧹', 'Clear'),
    btn('reset', '↺', 'Reset'),
    slider('pp-gravity', 'Gravity', 0, 3, 0.05, round2(clamp(bp.gravity, 0, 3))),
    slider('pp-bounce', 'Bounce', 0, 1, 0.05, subject === 'bounce' ? 0.85 : 0.6),
  ].join('');
  return {
    css: '',
    stage: '<canvas id="pp-canvas" role="img" aria-label="Physics sandbox"></canvas>',
    controls,
    script: PHYSICS_JS,
    cfg: { physics: { subject } },
  };
}
