import { PRESET_PALETTES, type ThemePalette, type ToyApp } from '../../types/os';
import { utf8ByteLength } from '../../runtime/storage';
import {
  creatorBadgeHtml,
  escapeHtml,
  renderStarterDocument,
  resolveStarterConfig,
  starterScript,
  type StarterBuildOptions,
} from '../shared/document';
import body from './body.html?raw';
import css from './style.css?raw';

const DEFAULT_PALETTE: ThemePalette = PRESET_PALETTES[5]; // Cyber Cobalt

const script = starterScript(
  import.meta.glob<string>('./game/*.js', { query: '?raw', import: 'default', eager: true }),
);

const DEFAULT_PRESET_NAMES = new Set(['binary star', 'ring nebula', 'slingshot chaos', 'zero-g paint']);

/** Extra mode buttons for custom modes that are not one of the built-in presets. */
function customModesRowHtml(customModes: string[]): string {
  const extraModes = customModes.filter((m) => !DEFAULT_PRESET_NAMES.has(m.trim().toLowerCase()));
  if (extraModes.length === 0) return '<div class="btn-row" id="customModesRow" style="display:none"></div>';
  const buttons = extraModes
    .map(
      (mode, idx) =>
        `<button class="btn mode-pill" type="button" data-custom-mode="${idx}" data-mode-label="${escapeHtml(mode)}">${escapeHtml(mode)}</button>`,
    )
    .join('');
  return `<div class="btn-row" id="customModesRow">${buttons}</div>`;
}

export function buildGravityWellsHtml(options: StarterBuildOptions = {}): string {
  const config = resolveStarterConfig(
    { ...options, customModes: (options.customModes ?? []).filter(Boolean) },
    'Gravity Wells',
    DEFAULT_PALETTE,
  );
  return renderStarterDocument({ css, body, script }, config, {
    CREATOR_BADGE: creatorBadgeHtml('div', config.creatorName),
    CUSTOM_MODES_ROW: customModesRowHtml(config.customModes),
  });
}

export function createGravityWellsApp(): ToyApp {
  const now = Date.now();
  const palette = DEFAULT_PALETTE;
  const html = buildGravityWellsHtml({ palette, buttonLayout: 'bottom' });

  return {
    id: 'starter-gravity-wells',
    slug: 'gravity-wells',
    category: 'physics',
    description:
      'N-body orbit sandbox using semi-implicit (symplectic) Euler. Slingshot comets with a trajectory preview, place attractor and repulsor wells, and try four presets.',
    isStarter: true,
    isDefaultGame: false,
    pinned: true,
    createdAt: now,
    updatedAt: now,
    currentVersion: 1,
    customization: {
      title: 'Gravity Wells',
      subtitle: 'N-Body Orbital Sandbox',
      icon: 'orbit',
      badgeColor: palette.primary,
      palette,
      buttonLayout: 'bottom',
      customModes: ['Binary Star', 'Ring Nebula', 'Slingshot Chaos', 'Zero-G Paint'],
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
        prompt:
          'Gravity Wells N-body orbit sandbox with slingshot trajectory preview, attractor/repulsor wells, 4 presets and chimes on close passes',
        changelog:
          'Initial release: symplectic Euler N-body orbits, dashed trajectory preview, attractor/repulsor wells and chimes.',
        skillsUsed: ['physics-sandbox', 'canvas-art', 'audio-synth', 'mobile-os-ux', 'personal-customizer'],
        html,
        sizeBytes: utf8ByteLength(html),
        verificationScore: 100,
      },
    ],
  };
}
