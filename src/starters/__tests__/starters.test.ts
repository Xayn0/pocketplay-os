import { describe, expect, it } from 'vitest';
import { PRESET_PALETTES, type ButtonLayout, type ThemePalette } from '../../types/os';
import { verifyAndRepairToy } from '../../runtime';
import {
  buildChaosPendulumHtml,
  buildFlapSlingHtml,
  buildGravityWellsHtml,
  buildMiniEvoWalkerHtml,
  buildPocketSynthHtml,
  createDefaultStarterToys,
  createLinkedStudioApps,
  isTrustedHostedStudioApp,
  isTrustedHostedStudioUrl,
  type StarterBuildOptions,
} from '../index';

function extractInlineScripts(html: string): string[] {
  const scripts: string[] = [];
  const regex = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null = regex.exec(html);
  while (match !== null) {
    scripts.push(match[1]);
    match = regex.exec(html);
  }
  return scripts;
}

const BUILDERS: Array<{ name: string; build: (opts?: StarterBuildOptions) => string }> = [
  { name: 'FlapSling', build: buildFlapSlingHtml },
  { name: 'Chaos Pendulum Lab', build: buildChaosPendulumHtml },
  { name: 'BeatBox 16', build: buildPocketSynthHtml },
  { name: 'Mini EvoBot', build: buildMiniEvoWalkerHtml },
  { name: 'Gravity Wells', build: buildGravityWellsHtml },
];

const FORBIDDEN_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'localStorage', regex: /\blocalStorage\b/ },
  { label: 'sessionStorage', regex: /\bsessionStorage\b/ },
  { label: 'document.cookie', regex: /\bdocument\.cookie\b/ },
  { label: 'eval(', regex: /\beval\s*\(/ },
  { label: 'new Function(', regex: /\bnew\s+Function\s*\(/ },
  { label: 'window.top', regex: /\bwindow\.top\b/ },
  { label: 'window.parent.document', regex: /\bwindow\.parent\.document\b/ },
  { label: 'external script src', regex: /<script[^>]+src\s*=\s*["']https?:\/\//i },
  { label: 'external http/https URL', regex: /https?:\/\//i },
];

describe('PocketPlay OS Starter Toys', () => {
  it('createDefaultStarterToys returns FlapSling, the 3 linked studios, and 4 handcrafted starters', () => {
    const toys = createDefaultStarterToys();
    expect(toys).toHaveLength(8);
    expect(toys.map((t) => t.slug)).toEqual([
      'flapsling',
      'mujoco-rl-3d',
      'evobot-studio',
      'neural-lab-studio',
      'chaos-pendulum-lab',
      'beatbox-16',
      'mini-evobot',
      'gravity-wells',
    ]);

    const [flapSling, ...others] = toys;
    expect(flapSling.isDefaultGame).toBe(true);
    expect(flapSling.isStarter).toBe(true);
    expect(flapSling.pinned).toBe(true);

    for (const toy of others) {
      expect(toy.isDefaultGame).toBe(false);
      expect(toy.isStarter).toBe(true);
      expect(toy.pinned).toBe(true);
    }

    for (const toy of toys) {
      expect(toy.versions.length).toBeGreaterThanOrEqual(1);
      const latest = toy.versions[toy.versions.length - 1];
      const exactBytes = new TextEncoder().encode(latest.html).length;
      expect(latest.sizeBytes).toBe(exactBytes);
      expect(latest.skillsUsed.length).toBeGreaterThan(0);
      expect(latest.verificationScore).toBe(100);
    }
  });

  it('links the 3 hosted studios with an exact URL allowlist and offline placeholder HTML', () => {
    const studios = createLinkedStudioApps();
    expect(studios).toHaveLength(3);
    expect(studios.map((s) => ({ id: s.id, slug: s.slug, badge: s.badgeLabel, hostedUrl: s.hostedUrl }))).toEqual([
      {
        id: 'studio-mujoco-3d',
        slug: 'mujoco-rl-3d',
        badge: '3D RL',
        hostedUrl: 'https://xayn0.github.io/mujoco-rl-3d/',
      },
      {
        id: 'studio-evobot-2d',
        slug: 'evobot-studio',
        badge: 'Neuroevolution',
        hostedUrl: 'https://xayn0.github.io/evobot-studio/',
      },
      {
        id: 'studio-neurallab',
        slug: 'neural-lab-studio',
        badge: 'ML labs',
        hostedUrl: 'https://xayn0.github.io/neural-lab-studio/',
      },
    ]);

    for (const studio of studios) {
      expect(studio.category).toBe('ai-sim');
      expect(studio.pinned).toBe(true);
      expect(isTrustedHostedStudioApp(studio)).toBe(true);
      const { report } = verifyAndRepairToy(studio.versions[0].html, { title: studio.customization.title });
      expect(report.passed).toBe(true);
      expect(report.errors).toEqual([]);
      expect(report.score).toBe(100);
    }

    // Strict allowlist checks: untrusted hosts and non-starter apps are always rejected.
    expect(isTrustedHostedStudioUrl('https://xayn0.github.io/mujoco-rl-3d/')).toBe(true);
    expect(isTrustedHostedStudioUrl('https://xayn0.github.io.evil.com/mujoco-rl-3d/')).toBe(false);
    expect(isTrustedHostedStudioUrl('http://xayn0.github.io/mujoco-rl-3d/')).toBe(false);
    expect(isTrustedHostedStudioUrl('https://evil.example/app/')).toBe(false);
    // Only the exact studio URLs, not any page on the shared github.io origin.
    expect(isTrustedHostedStudioUrl('https://xayn0.github.io/some-other-repo/')).toBe(false);
    expect(isTrustedHostedStudioUrl('https://xayn0.github.io/mujoco-rl-3d/../pocketplay-os/')).toBe(false);
    expect(isTrustedHostedStudioUrl('https://xayn0.github.io/mujoco-rl-3d/?next=//evil.example')).toBe(false);
    expect(isTrustedHostedStudioApp({ ...studios[0], isStarter: false })).toBe(false);
  });

  it.each(BUILDERS)('$name inline <script> blocks parse cleanly via new Function', ({ build }) => {
    const html = build();
    const scripts = extractInlineScripts(html);
    expect(scripts.length).toBeGreaterThan(0);

    for (const script of scripts) {
      expect(script.trim().length).toBeGreaterThan(0);
      expect(() => new Function(script)).not.toThrow();
    }
  });

  it.each(BUILDERS)('$name passes all sandbox security and self-containment checks', ({ build }) => {
    const html = build();
    for (const { label, regex } of FORBIDDEN_PATTERNS) {
      expect(regex.test(html), `Found forbidden pattern "${label}"`).toBe(false);
    }

    // Must integrate cleanly with PocketPlay host bridge and HiDPI ResizeObserver
    expect(html).toContain('window.PocketPlay');
    expect(html).toContain('ResizeObserver');
    expect(html).toContain('devicePixelRatio');

    const { report } = verifyAndRepairToy(html);
    expect(report.passed).toBe(true);
    expect(report.errors).toEqual([]);
    expect(report.score).toBe(100);
  });

  it.each(BUILDERS)('$name reflects custom ThemePalette, ButtonLayout, and creatorName', ({ build }) => {
    const customPalette: ThemePalette = {
      ...PRESET_PALETTES[4], // Paper Daylight (light mode)
      primary: '#1122aa',
      secondary: '#cc3377',
      bg: '#faf5ff',
      surface: '#ffffff',
      text: '#111827',
      mode: 'light',
    };

    const topHtml = build({
      palette: customPalette,
      buttonLayout: 'top',
      creatorName: 'Ada Lovelace',
      customModes: ['Turbo'],
    });
    const bottomHtml = build({
      palette: customPalette,
      buttonLayout: 'bottom',
      creatorName: 'Ada Lovelace',
    });

    // Palette visibly embedded in CSS variables & theme mode attribute
    expect(topHtml).toContain('--primary: #1122aa');
    expect(topHtml).toContain('--secondary: #cc3377');
    expect(topHtml).toContain('--bg: #faf5ff');
    expect(topHtml).toContain('data-theme-mode="light"');

    // Button layout visibly differentiated between top and bottom
    expect(topHtml).toContain('data-button-layout="top"');
    expect(bottomHtml).toContain('data-button-layout="bottom"');
    expect(topHtml).not.toEqual(bottomHtml);

    // Creator name rendered visibly
    expect(topHtml).toContain('by Ada Lovelace');

    // All layout modes parse cleanly with custom options
    const layouts: ButtonLayout[] = ['top', 'bottom', 'floating-right', 'minimal'];
    for (const layout of layouts) {
      const html = build({
        palette: customPalette,
        buttonLayout: layout,
        creatorName: 'Maker <Test>',
      });
      expect(html).toContain(`data-button-layout="${layout}"`);
      expect(html).toContain('Maker &lt;Test&gt;');
      const scripts = extractInlineScripts(html);
      for (const script of scripts) {
        expect(() => new Function(script)).not.toThrow();
      }
    }
  });

  it('includes signature gameplay and interactive features per starter', () => {
    const flapHtml = buildFlapSlingHtml();
    expect(flapHtml).toContain('Campaign');
    expect(flapHtml).toContain('Bus Run');
    expect(flapHtml).toContain('flapSlingStats');
    expect(flapHtml).toContain('0.035'); // 35ms hit-stop micro-freeze

    const chaosHtml = buildChaosPendulumHtml();
    expect(chaosHtml).toContain('stepRK4');
    expect(chaosHtml).toContain('0.001');
    expect(chaosHtml).toContain('Jupiter');
    expect(chaosHtml).toContain('Mars');

    const synthHtml = buildPocketSynthHtml();
    expect(synthHtml).toContain('Cyber Funk');
    expect(synthHtml).toContain('Lo-Fi Study');
    expect(synthHtml).toContain('Arcade Rush');
    expect(synthHtml).toContain('Ambient Drift');
    expect(synthHtml).toContain('createAnalyser');

    const evoHtml = buildMiniEvoWalkerHtml();
    expect(evoHtml).toContain('POP_SIZE = 8');
    expect(evoHtml).toContain('forwardNet');
    expect(evoHtml).toContain('data-speed="6"');
    expect(evoHtml).toContain('Next Gen');

    const gravityHtml = buildGravityWellsHtml();
    expect(gravityHtml).toContain('stepSymplecticEuler');
    expect(gravityHtml).toContain('Binary Star');
    expect(gravityHtml).toContain('Ring Nebula');
    expect(gravityHtml).toContain('Slingshot Chaos');
    expect(gravityHtml).toContain('Zero-G Paint');
    expect(gravityHtml).toContain('Attractor');
    expect(gravityHtml).toContain('Repulsor');
    expect(gravityHtml).toContain('Clear Comets');
    expect(gravityHtml).toContain('gravityWellsPrefs');
  });
});
