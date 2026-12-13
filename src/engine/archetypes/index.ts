import type { ToyBlueprint } from '../blueprint';
import { arcadeParts } from './arcade';
import { artParts } from './art';
import { converterParts } from './converter';
import { musicParts } from './music';
import type { ArchetypeParts } from './parts';
import { physicsParts } from './physics';
import { puzzleParts } from './puzzle';
import { studyParts } from './study';
import { timerParts } from './timer';

export type { ArchetypeParts } from './parts';

/** Picks the archetype module that renders the stage, controls and engine for a blueprint. */
export function partsFor(bp: ToyBlueprint): ArchetypeParts {
  switch (bp.archetype) {
    case 'arcade': return arcadeParts(bp);
    case 'puzzle': return puzzleParts(bp);
    case 'physics': return physicsParts(bp);
    case 'music': return musicParts(bp);
    case 'art': return artParts(bp);
    case 'timer': return timerParts(bp);
    case 'converter': return converterParts(bp);
    case 'study': return studyParts(bp);
  }
}
