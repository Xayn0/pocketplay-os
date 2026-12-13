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

const DEFAULT_PALETTE: ThemePalette = PRESET_PALETTES[3]; // Vapor Orchid

const script = starterScript(
  import.meta.glob<string>('./game/*.js', { query: '?raw', import: 'default', eager: true }),
);

export function buildPocketSynthHtml(options: StarterBuildOptions = {}): string {
  const config = resolveStarterConfig(options, 'BeatBox 16', DEFAULT_PALETTE);
  return renderStarterDocument({ css, body, script }, config, {
    CREATOR_BADGE: creatorBadgeHtml('span', config.creatorName),
  });
}

export function createPocketSynthApp(): ToyApp {
  const now = Date.now();
  const palette = DEFAULT_PALETTE;
  const html = buildPocketSynthHtml({ palette, buttonLayout: 'bottom' });

  return {
    id: 'starter-beatbox-16',
    slug: 'beatbox-16',
    category: 'music',
    description:
      '16-step pocket WebAudio groovebox with Kick, Snare, Hi-Hat, Sub Bass, Synth Lead, live oscilloscope, 4 instant groove presets, and playable octave touch pads.',
    isStarter: true,
    isDefaultGame: false,
    pinned: true,
    createdAt: now,
    updatedAt: now,
    currentVersion: 1,
    customization: {
      title: 'BeatBox 16',
      subtitle: '16-Step Synth & Groovebox',
      icon: 'music',
      badgeColor: palette.primary,
      palette,
      buttonLayout: 'bottom',
      customModes: ['Cyber Funk', 'Lo-Fi Study', 'Arcade Rush', 'Ambient Drift'],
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
        prompt: 'BeatBox 16 WebAudio sequencer with 5 synthesized voices, 4 groove presets, BPM/Swing, oscilloscope, and playable octave pads',
        changelog: 'Initial release with pure WebAudio synthesis, AnalyserNode oscilloscope, and persistent patterns.',
        skillsUsed: ['audio-synth', 'mobile-os-ux', 'personal-customizer', 'offline-vault'],
        html,
        sizeBytes: utf8ByteLength(html),
        verificationScore: 100,
      },
    ],
  };
}
