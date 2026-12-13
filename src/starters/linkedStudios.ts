import { PRESET_PALETTES, type ThemePalette, type ToyApp } from '../types/os';

export const TRUSTED_HOSTED_STUDIO_PREFIX = 'https://xayn0.github.io/';

/**
 * Strictly allowlists hosted studio URLs to https://xayn0.github.io/ paths only.
 */
export function isTrustedHostedStudioUrl(url?: string): boolean {
  if (typeof url !== 'string' || !url.startsWith(TRUSTED_HOSTED_STUDIO_PREFIX)) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.origin === 'https://xayn0.github.io';
  } catch {
    return false;
  }
}

/**
 * Returns true ONLY for built-in starter apps whose hostedUrl is on the trusted studio allowlist.
 * User-created, evolved, or remix-imported apps are NEVER allowed to bypass the srcdoc sandbox.
 */
export function isTrustedHostedStudioApp(app?: ToyApp | null): app is ToyApp & { hostedUrl: string } {
  return Boolean(app && app.isStarter === true && app.hostedUrl && isTrustedHostedStudioUrl(app.hostedUrl));
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function utf8Bytes(text: string): number {
  return new TextEncoder().encode(text).length;
}

interface FlagshipStudioSpec {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  badgeLabel: string;
  description: string;
  hostedUrl: string;
  icon: string;
  palette: ThemePalette;
  highlights: string[];
  accentGlyph: string;
}

function buildStudioFallbackHtml(spec: FlagshipStudioSpec): string {
  const { palette } = spec;
  const highlightsHtml = spec.highlights
    .map((item) => `<li><span class="dot" aria-hidden="true"></span><span>${escapeHtml(item)}</span></li>`)
    .join('');
  return `<!doctype html>
<html lang="en" data-theme-mode="${escapeHtml(palette.mode)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<title>${escapeHtml(spec.title)} — Offline Preview</title>
<style>
  :root {
    --primary: ${escapeHtml(palette.primary)};
    --secondary: ${escapeHtml(palette.secondary)};
    --bg: ${escapeHtml(palette.bg)};
    --surface: ${escapeHtml(palette.surface)};
    --text: ${escapeHtml(palette.text)};
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%;
    height: 100%;
    background: radial-gradient(circle at 20% 0%, color-mix(in srgb, var(--primary) 24%, transparent), transparent 55%),
      radial-gradient(circle at 85% 95%, color-mix(in srgb, var(--secondary) 24%, transparent), transparent 55%),
      var(--bg);
    color: var(--text);
    font: 15px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    display: grid;
    place-items: center;
    padding: 20px;
    touch-action: manipulation;
  }
  main {
    width: min(100%, 460px);
    border-radius: 24px;
    padding: 24px;
    background: color-mix(in srgb, var(--surface) 88%, transparent);
    border: 1px solid color-mix(in srgb, var(--primary) 35%, transparent);
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .top { display: flex; align-items: center; gap: 14px; }
  .badge-ico {
    width: 56px;
    height: 56px;
    border-radius: 18px;
    background: linear-gradient(135deg, var(--primary), var(--secondary));
    display: grid;
    place-items: center;
    font-size: 28px;
    flex: none;
  }
  .pill {
    display: inline-block;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    padding: 3px 10px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--primary) 20%, transparent);
    color: var(--primary);
    border: 1px solid color-mix(in srgb, var(--primary) 40%, transparent);
    margin-bottom: 4px;
  }
  h1 { font-size: 22px; font-weight: 800; letter-spacing: -0.02em; }
  p { font-size: 13px; opacity: 0.85; }
  ul { list-style: none; display: flex; flex-direction: column; gap: 8px; }
  li {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border-radius: 14px;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(255, 255, 255, 0.08);
    font-size: 13px;
    font-weight: 600;
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: linear-gradient(135deg, var(--primary), var(--secondary));
    flex: none;
  }
  .note {
    font-size: 12px;
    padding: 12px 14px;
    border-radius: 14px;
    background: rgba(255, 255, 255, 0.05);
    border: 1px dashed color-mix(in srgb, var(--secondary) 45%, transparent);
    opacity: 0.9;
  }
  button {
    min-height: 44px;
    border: 0;
    border-radius: 14px;
    background: linear-gradient(135deg, var(--primary), var(--secondary));
    color: #061018;
    font-weight: 800;
    font-size: 14px;
    cursor: pointer;
  }
</style>
</head>
<body>
<main>
  <div class="top">
    <div class="badge-ico" aria-hidden="true">${spec.accentGlyph}</div>
    <div>
      <span class="pill">${escapeHtml(spec.badgeLabel)}</span>
      <h1>${escapeHtml(spec.title)}</h1>
      <p>${escapeHtml(spec.subtitle)}</p>
    </div>
  </div>
  <p>${escapeHtml(spec.description)}</p>
  <ul>${highlightsHtml}</ul>
  <div class="note">
    Live interactive WASM studio hosted at <strong>${escapeHtml(spec.hostedUrl.replace(/^https?:\/\//, ''))}</strong>.
    Connect to the internet or tap <strong>Open Full Tab</strong> in the PocketPlay OS top bar to launch the full engine.
  </div>
  <button type="button" id="pp-ping">Check Studio Status</button>
</main>
<script>
(function () {
  var btn = document.getElementById('pp-ping');
  if (btn) {
    btn.addEventListener('click', function () {
      var msg = ${JSON.stringify(`${spec.title} requires an active connection for the live WASM studio.`)};
      if (window.PocketPlay && typeof window.PocketPlay.toast === 'function') {
        window.PocketPlay.toast(msg);
      }
    });
  }
})();
</script>
</body>
</html>`;
}

const FLAGSHIP_STUDIO_SPECS: readonly FlagshipStudioSpec[] = [
  {
    id: 'studio-mujoco-3d',
    slug: 'mujoco-rl-3d',
    title: 'MuJoCo RL 3D',
    subtitle: '3D Physics & RL',
    badgeLabel: 'Flagship 3D',
    description: 'Full 3D MuJoCo WASM reinforcement learning studio for training bipedal and quadruped robots live in your browser.',
    hostedUrl: 'https://xayn0.github.io/mujoco-rl-3d/',
    icon: 'cpu',
    palette: {
      ...PRESET_PALETTES[5], // Cyber Cobalt
      id: 'studio-mujoco-cobalt',
      name: 'MuJoCo Cobalt',
      primary: '#38bdf8',
      secondary: '#6366f1',
    },
    highlights: [
      'Real-time 3D MuJoCo physics compiled to WebAssembly',
      'Live PPO / Evolution policy training & joint telemetry',
      'Interactive 3D orbit camera & instant robot presets',
    ],
    accentGlyph: '🦾',
  },
  {
    id: 'studio-evobot-2d',
    slug: 'evobot-studio',
    title: 'EvoBot 2D',
    subtitle: '2D Robotics Lab',
    badgeLabel: '2D Robotics',
    description: 'Evolve 2D neural-controlled walking creatures with real rigid-body physics, mutation controls, and 9:16 video export.',
    hostedUrl: 'https://xayn0.github.io/evobot-studio/',
    icon: 'bot',
    palette: {
      ...PRESET_PALETTES[2], // Emerald Pulse
      id: 'studio-evobot-emerald',
      name: 'EvoBot Emerald',
      primary: '#34d399',
      secondary: '#06b6d4',
    },
    highlights: [
      'Generational neuroevolution with parallel creature populations',
      'Custom limb builders, terrain courses, and fitness graphs',
      'Built-in 9:16 Reel recording for sharing top walkers',
    ],
    accentGlyph: '🤖',
  },
  {
    id: 'studio-neurallab',
    slug: 'neural-lab-studio',
    title: 'NeuralLab 6-in-1',
    subtitle: '6 Interactive AI Labs',
    badgeLabel: '6 AI Labs',
    description: 'Six hands-on interactive neural network, attention, diffusion, and RL laboratories built for visual intuition.',
    hostedUrl: 'https://xayn0.github.io/neural-lab-studio/',
    icon: 'sparkles',
    palette: {
      ...PRESET_PALETTES[3], // Vapor Orchid
      id: 'studio-neurallab-orchid',
      name: 'NeuralLab Orchid',
      primary: '#f472b6',
      secondary: '#a855f7',
    },
    highlights: [
      '6 interactive visual AI laboratories in one studio',
      'Live weight heatmaps, gradient stepping, and loss curves',
      'Zero-setup browser execution with tactile controls',
    ],
    accentGlyph: '🧠',
  },
];

function createStudioApp(spec: FlagshipStudioSpec, timestamp: number): ToyApp {
  const html = buildStudioFallbackHtml(spec);
  return {
    id: spec.id,
    slug: spec.slug,
    category: 'ai-sim',
    description: spec.description,
    isStarter: true,
    isDefaultGame: false,
    pinned: true,
    hostedUrl: spec.hostedUrl,
    badgeLabel: spec.badgeLabel,
    createdAt: timestamp,
    updatedAt: timestamp,
    currentVersion: 1,
    customization: {
      title: spec.title,
      subtitle: spec.subtitle,
      icon: spec.icon,
      badgeColor: spec.palette.primary,
      palette: { ...spec.palette },
      buttonLayout: 'minimal',
      customModes: [],
    },
    capabilities: {
      storage: true,
      audio: true,
      haptics: true,
      canvas: true,
      motion: true,
    },
    versions: [
      {
        version: 1,
        timestamp,
        prompt: `${spec.title} flagship hosted AI studio (${spec.badgeLabel})`,
        changelog: `Embedded Flagship AI Studio: ${spec.title} (${spec.badgeLabel}).`,
        skillsUsed: ['mobile-os-ux', 'physics-sandbox', 'offline-vault'],
        html,
        sizeBytes: utf8Bytes(html),
        verificationScore: 100,
      },
    ],
  };
}

/**
 * Creates the 3 pinned Flagship AI Studio apps embedded inside PocketPlay OS v2.0.
 */
export function createFlagshipStudioApps(): ToyApp[] {
  const baseTs = 1_740_000_000_000;
  return FLAGSHIP_STUDIO_SPECS.map((spec, idx) => createStudioApp(spec, baseTs + idx * 1000));
}
