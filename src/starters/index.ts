import type { ButtonLayout, ThemePalette, ToyApp } from '../types/os';
import { buildChaosPendulumHtml, createChaosPendulumApp } from './chaosPendulum';
import {
  createFlagshipStudioApps,
  isTrustedHostedStudioApp,
  isTrustedHostedStudioUrl,
  TRUSTED_HOSTED_STUDIO_PREFIX,
} from './flagshipStudios';
import { buildFlapSlingHtml, createFlapSlingApp } from './flapSling';
import { buildGravityWellsHtml, createGravityWellsApp } from './gravityWells';
import { buildMiniEvoWalkerHtml, createMiniEvoWalkerApp } from './miniEvoWalker';
import { buildPocketSynthHtml, createPocketSynthApp } from './pocketSynth';

/**
 * Personalization and layout options passed when compiling any starter toy HTML.
 */
export interface StarterBuildOptions {
  palette?: ThemePalette;
  buttonLayout?: ButtonLayout;
  creatorName?: string;
  customModes?: string[];
  title?: string;
}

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
  createFlagshipStudioApps,
  isTrustedHostedStudioApp,
  isTrustedHostedStudioUrl,
  TRUSTED_HOSTED_STUDIO_PREFIX,
};

/**
 * Creates the curated built-in starter toys and 3 pinned Flagship AI Studios
 * for PocketPlay OS, with FlapSling marked as the default flagship game.
 */
export function createDefaultStarterToys(): ToyApp[] {
  return [
    createFlapSlingApp(),
    ...createFlagshipStudioApps(),
    createChaosPendulumApp(),
    createPocketSynthApp(),
    createMiniEvoWalkerApp(),
    createGravityWellsApp(),
  ];
}
