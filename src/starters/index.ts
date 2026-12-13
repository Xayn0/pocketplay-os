import type { ToyApp } from '../types/os';
import { buildChaosPendulumHtml, createChaosPendulumApp } from './chaosPendulum';
import {
  createLinkedStudioApps,
  isTrustedHostedStudioApp,
  isTrustedHostedStudioUrl,
  TRUSTED_HOSTED_STUDIO_PREFIX,
} from './linkedStudios';
import { buildFlapSlingHtml, createFlapSlingApp } from './flapSling';
import { buildGravityWellsHtml, createGravityWellsApp } from './gravityWells';
import { buildMiniEvoWalkerHtml, createMiniEvoWalkerApp } from './miniEvoWalker';
import { buildPocketSynthHtml, createPocketSynthApp } from './pocketSynth';

export type { StarterBuildOptions } from './shared/document';

export {
  buildFlapSlingHtml,
  createFlapSlingApp,
  buildChaosPendulumHtml,
  createChaosPendulumApp,
  buildPocketSynthHtml,
  createPocketSynthApp,
  buildMiniEvoWalkerHtml,
  createMiniEvoWalkerApp,
  buildGravityWellsHtml,
  createGravityWellsApp,
  createLinkedStudioApps,
  isTrustedHostedStudioApp,
  isTrustedHostedStudioUrl,
  TRUSTED_HOSTED_STUDIO_PREFIX,
};

/**
 * Creates the built-in starter toys and the three linked studios, with
 * FlapSling marked as the default game.
 */
export function createDefaultStarterToys(): ToyApp[] {
  return [
    createFlapSlingApp(),
    ...createLinkedStudioApps(),
    createChaosPendulumApp(),
    createPocketSynthApp(),
    createMiniEvoWalkerApp(),
    createGravityWellsApp(),
  ];
}
