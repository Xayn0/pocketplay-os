import { PRESET_PALETTES, type ThemePalette, type ToyApp } from '../../types/os';
import { utf8ByteLength } from '../../runtime/storage';
import {
  creatorBadgeHtml,
  renderStarterDocument,
  resolveStarterConfig,
  starterScript,
  type StarterBuildOptions,
} from '../shared/document';
import body from './body.html?raw';
import css from './style.css?raw';

const DEFAULT_PALETTE: ThemePalette = PRESET_PALETTES[2]; // Emerald Pulse

const script = starterScript(
  import.meta.glob<string>('./game/*.js', { query: '?raw', import: 'default', eager: true }),
);

export function buildMiniEvoWalkerHtml(options: StarterBuildOptions = {}): string {
  const config = resolveStarterConfig(options, 'Mini EvoBot', DEFAULT_PALETTE);
  return renderStarterDocument({ css, body, script }, config, {
    CREATOR_BADGE: creatorBadgeHtml('div', config.creatorName),
  });
}

export function createMiniEvoWalkerApp(): ToyApp {
  const now = Date.now();
  const palette = DEFAULT_PALETTE;
  const html = buildMiniEvoWalkerHtml({ palette, buttonLayout: 'bottom' });

  return {
    id: 'starter-mini-evobot',
    slug: 'mini-evobot',
    category: 'ai-sim',
    description:
      'Pocket 2D neuroevolution robotics lab! Watch 8 articulated stick-walkers learn to walk via tiny neural nets with live fitness graphs and 1x / 3x / 6x training speeds.',
    isStarter: true,
    isDefaultGame: false,
    pinned: true,
    createdAt: now,
    updatedAt: now,
    currentVersion: 1,
    customization: {
      title: 'Mini EvoBot',
      subtitle: '2D Neuroevolution Walker',
      icon: 'bot',
      badgeColor: palette.primary,
      palette,
      buttonLayout: 'bottom',
      customModes: ['1x', '3x', '6x'],
    },
    capabilities: {
      storage: true,
      audio: true,
      haptics: true,
      canvas: true,
      motion: false,
    },
    versions: [
      {
        version: 1,
        timestamp: now,
        prompt: 'Mini EvoBot 2D articulated stick-walker neuroevolution simulator with 8 parallel walkers, neural nets, speed toggle, and live fitness',
        changelog: 'Initial release with 8-walker population, neural PD joint torque actuators, sparkline graph, and speed controls.',
        skillsUsed: ['physics-sandbox', 'mobile-os-ux', 'personal-customizer', 'offline-vault'],
        html,
        sizeBytes: utf8ByteLength(html),
        verificationScore: 100,
      },
    ],
  };
}
