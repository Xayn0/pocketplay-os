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

const DEFAULT_PALETTE: ThemePalette = PRESET_PALETTES[1]; // Solar Ember

const script = starterScript(
  import.meta.glob<string>('./game/*.js', { query: '?raw', import: 'default', eager: true }),
);

export function buildFlapSlingHtml(options: StarterBuildOptions = {}): string {
  const config = resolveStarterConfig(options, 'FlapSling', DEFAULT_PALETTE);
  return renderStarterDocument({ css, body, script }, config, {
    CREATOR_BADGE: creatorBadgeHtml('div', config.creatorName),
  });
}

export function createFlapSlingApp(): ToyApp {
  const now = Date.now();
  const palette = DEFAULT_PALETTE;
  const html = buildFlapSlingHtml({ palette, buttonLayout: 'bottom' });

  return {
    id: 'starter-flapsling',
    slug: 'flapsling',
    category: 'game',
    description:
      'Slingshot launch plus flap-to-steer flight. Knock down glass, wood and stone fortresses across five hand-built stages, procedural stages after that, and an endless Bus Run.',
    isStarter: true,
    isDefaultGame: true,
    pinned: true,
    createdAt: now,
    updatedAt: now,
    currentVersion: 1,
    customization: {
      title: 'FlapSling',
      subtitle: 'Slingshot × Flappy Demolition',
      icon: 'flame',
      badgeColor: palette.primary,
      palette,
      buttonLayout: 'bottom',
      customModes: ['Campaign', 'Bus Run'],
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
        prompt: 'FlapSling slingshot and flap arcade game',
        changelog: 'Initial release: 5 hand-built fortresses, procedural stages from 6 on, endless Bus Run and Web Audio sound effects.',
        skillsUsed: ['arcade-2d', 'physics-sandbox', 'audio-synth', 'mobile-os-ux', 'personal-customizer'],
        html,
        sizeBytes: utf8ByteLength(html),
        verificationScore: 100,
      },
    ],
  };
}
