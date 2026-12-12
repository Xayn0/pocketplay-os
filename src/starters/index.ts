import type { ButtonLayout, ThemePalette, ToyApp } from '../types/os';
import { buildChaosPendulumHtml, createChaosPendulumApp } from './chaosPendulum';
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
};

/**
 * Creates the 5 curated built-in starter toys for PocketPlay OS,
 * with FlapSling marked as the default flagship game.
 */
export function createDefaultStarterToys(): ToyApp[] {
  return [
    createFlapSlingApp(),
    createChaosPendulumApp(),
    createPocketSynthApp(),
    createMiniEvoWalkerApp(),
    createGravityWellsApp(),
  ];
}
