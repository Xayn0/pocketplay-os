import { PRESET_PALETTES, type ThemePalette, type ToyApp } from '../types/os';

/**
 * Linked studios: three separate browser apps by the same author (MuJoCo RL 3D,
 * EvoBot 2D, NeuralLab) that appear on the home screen and open inside the
 * runner, loaded live from their own GitHub Pages sites. They are not built
 * by PocketPlay and are not stored in the vault; each entry also carries a
 * small offline placeholder document that is shown when the app is exported.
 *
 * Hosted studios run in a normal (non-sandboxed) iframe because they need
 * same-origin features such as Web Workers and service workers, and they share
 * the https://xayn0.github.io origin with PocketPlay anyway. Only the exact
 * URLs below are trusted, and only on built-in starter entries; user-made and
 * imported apps always run in the opaque-origin srcdoc sandbox.
 */
export const TRUSTED_HOSTED_STUDIO_PREFIX = 'https://xayn0.github.io/';

const TRUSTED_STUDIO_URLS: ReadonlySet<string> = new Set([
  'https://xayn0.github.io/mujoco-rl-3d/',
  'https://xayn0.github.io/evobot-studio/',
  'https://xayn0.github.io/neural-lab-studio/',
]);

/** True only for the exact URLs of the three linked studios. */
export function isTrustedHostedStudioUrl(url?: string): boolean {
  if (typeof url !== 'string' || !TRUSTED_STUDIO_URLS.has(url)) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.origin === 'https://xayn0.github.io' && parsed.href === url;
  } catch {
    return false;
  }
}

/**
 * True only for built-in starter entries whose hostedUrl is one of the linked
 * studios. User-created, evolved and imported apps never bypass the sandbox.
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

interface LinkedStudioSpec {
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

function buildStudioFallbackHtml(spec: LinkedStudioSpec): string {
  const { palette } = spec;
  const highlightsHtml = spec.highlights
    .map((item) => `<li><span class="dot" aria-hidden="true"></span><span>${escapeHtml(item)}</span></li>`)
    .join('');
  return `<!doctype html>
<html lang="en" data-theme-mode="${escapeHtml(palette.mode)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<title>${escapeHtml(spec.title)}</title>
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
    This is a separate app hosted at <strong>${escapeHtml(spec.hostedUrl.replace(/^https?:\/\//, ''))}</strong>.
    It needs an internet connection; use <strong>Open Full Tab</strong> in the top bar to open it directly.
  </div>
  <button type="button" id="pp-ping">Why is this a placeholder?</button>
</main>
<script>
(function () {
  var btn = document.getElementById('pp-ping');
  if (btn) {
    btn.addEventListener('click', function () {
      var msg = ${JSON.stringify(`${spec.title} is loaded from its own website and needs a connection.`)};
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

const LINKED_STUDIO_SPECS: readonly LinkedStudioSpec[] = [
  {
    id: 'studio-mujoco-3d',
    slug: 'mujoco-rl-3d',
    title: 'MuJoCo RL 3D',
    subtitle: '3D physics & RL',
    badgeLabel: '3D RL',
    description: 'Separate project: MuJoCo physics compiled to WebAssembly, with legged robots trained by reinforcement learning in the browser.',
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
      'MuJoCo physics running as WebAssembly',
      'Policy training in a Web Worker with live telemetry',
      'Quadruped, ant and humanoid presets',
    ],
    accentGlyph: '🦾',
  },
  {
    id: 'studio-evobot-2d',
    slug: 'evobot-studio',
    title: 'EvoBot 2D',
    subtitle: '2D neuroevolution lab',
    badgeLabel: 'Neuroevolution',
    description: 'Separate project: walking creatures with neural-network controllers, evolved on a custom 2D rigid-body physics engine.',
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
      'Population-based neuroevolution',
      'Custom 2D rigid-body physics',
      'Fitness charts per generation',
    ],
    accentGlyph: '🤖',
  },
  {
    id: 'studio-neurallab',
    slug: 'neural-lab-studio',
    title: 'NeuralLab 6-in-1',
    subtitle: 'Interactive ML visualizations',
    badgeLabel: 'ML labs',
    description: 'Separate project: six small interactive visualizations of neural networks, attention, diffusion and reinforcement learning.',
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
      'Six labs in one page',
      'Weight heatmaps, gradient steps and loss curves',
      'Runs fully in the browser',
    ],
    accentGlyph: '🧠',
  },
];

function createStudioApp(spec: LinkedStudioSpec, timestamp: number): ToyApp {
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
        prompt: `${spec.title} (linked app)`,
        changelog: `Linked app: ${spec.title}, loaded from ${spec.hostedUrl}.`,
        skillsUsed: ['mobile-os-ux', 'physics-sandbox', 'offline-vault'],
        html,
        sizeBytes: utf8Bytes(html),
        verificationScore: 100,
      },
    ],
  };
}

/** Creates the three pinned linked-studio entries. */
export function createLinkedStudioApps(): ToyApp[] {
  const baseTs = 1_740_000_000_000;
  return LINKED_STUDIO_SPECS.map((spec, idx) => createStudioApp(spec, baseTs + idx * 1000));
}
