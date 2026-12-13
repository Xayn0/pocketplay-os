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

const DEFAULT_PALETTE: ThemePalette = PRESET_PALETTES[0]; // Midnight Neon

const script = starterScript(
  import.meta.glob<string>('./game/*.js', { query: '?raw', import: 'default', eager: true }),
);

export function buildChaosPendulumHtml(options: StarterBuildOptions = {}): string {
  const config = resolveStarterConfig(options, 'Chaos Pendulum Lab', DEFAULT_PALETTE);
  return renderStarterDocument({ css, body, script }, config, {
    CREATOR_BADGE: creatorBadgeHtml('div', config.creatorName),
  });
}

export function createChaosPendulumApp(): ToyApp {
  const now = Date.now();
  const palette = DEFAULT_PALETTE;
  const html = buildChaosPendulumHtml({ palette, buttonLayout: 'bottom' });

  return {
    id: 'starter-chaos-pendulum',
    slug: 'chaos-pendulum-lab',
    category: 'physics',
    description:
      'Double pendulum integrated with fourth-order Runge-Kutta (RK4). Up to 10 ghost pendulums start 0.001 rad apart to show chaotic divergence, under Moon, Earth, Mars or Jupiter gravity.',
    isStarter: true,
    isDefaultGame: false,
    pinned: true,
    createdAt: now,
    updatedAt: now,
    currentVersion: 1,
    customization: {
      title: 'Chaos Pendulum Lab',
      subtitle: 'RK4 Butterfly-Effect Sandbox',
      icon: 'orbit',
      badgeColor: palette.primary,
      palette,
      buttonLayout: 'bottom',
      customModes: ['Moon', 'Earth', 'Mars', 'Jupiter'],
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
        prompt: 'Chaos Pendulum Lab with RK4 physics, 1-10 ghosts at 0.001 rad offset, drag-to-throw, gravity presets, and pentatonic chimes',
        changelog: 'Initial release: RK4 integrator, ghost trails and Web Audio chimes.',
        skillsUsed: ['physics-sandbox', 'canvas-art', 'audio-synth', 'mobile-os-ux', 'personal-customizer'],
        html,
        sizeBytes: utf8ByteLength(html),
        verificationScore: 100,
      },
    ],
  };
}
