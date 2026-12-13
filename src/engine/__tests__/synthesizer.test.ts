import { describe, expect, it, vi } from 'vitest';
import type { BuildProgressEvent, ToyApp } from '../../types/os';
import {
  SKILL_REGISTRY,
  buildCompactPollinationsPrompt,
  buildSkillSystemPrompt,
  deriveTitleFromPrompt,
  evolveToy,
  extractHtmlFromModelOutput,
  extractTitleFromHtml,
  getGuidedIntakeChips,
  inferIconFromPrompt,
  isAiGeneratedHtml,
  patchCustomAppHtml,
  readBlueprint,
  renderToyHtml,
  routeSkills,
  describeHtmlOrigin,
  blueprintFromTraits,
  synthesizeToy,
  verifyToyHtml,
} from '../index';
import {
  getEnvApiKeyForMode,
  getPreferredEnvProviderConfig,
  resolveEffectiveProviderConfig,
} from '../../config/envKeys';

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

const FORBIDDEN = [/localStorage/, /sessionStorage/, /document\.cookie/, /<script[^>]+src=["']?http/i, /\beval\(/, /new Function\(/, /window\.top/, /window\.parent/];

function inlineScripts(html: string): string[] {
  const out: string[] = [];
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    if (/type=["'](?!text\/javascript|module)/i.test(m[1])) continue;
    out.push(m[2]);
  }
  return out;
}

function latestHtml(app: ToyApp): string {
  return app.versions[app.versions.length - 1].html;
}

function expectSafeAndValid(html: string) {
  expect(html.length).toBeGreaterThan(2000);
  expect(html).toMatch(/^<!DOCTYPE html>/);
  expect(html).toContain('name="viewport"');
  expect(html).toContain('touch-action');
  expect(html).toContain('window.PocketPlay');
  expect(html).toContain('reportError');
  for (const re of FORBIDDEN) expect(html).not.toMatch(re);
  const scripts = inlineScripts(html);
  expect(scripts.length).toBeGreaterThanOrEqual(3);
  for (const code of scripts) {
    // Syntax check only: the function is compiled, never invoked.
    expect(() => new Function(code)).not.toThrow();
  }
}

interface DomRun {
  errors: string[];
  toasts: string[];
  storage: Map<string, unknown>;
  html: string;
}

function stubCanvasContext(): unknown {
  const gradient = { addColorStop() {} };
  const store: Record<string | symbol, unknown> = {};
  return new Proxy(store, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === 'getImageData' || prop === 'createImageData') return () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 });
      if (prop === 'measureText') return () => ({ width: 10 });
      return () => gradient;
    },
    set(target, prop, value) {
      target[prop] = value;
      return true;
    },
  });
}

function fakeAudioContext() {
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} });
  const node = () => ({
    connect() {}, disconnect() {}, start() {}, stop() {}, type: 'sine', buffer: null, fftSize: 1024,
    frequency: param(), gain: param(), Q: param(),
    getByteTimeDomainData(arr: Uint8Array) { arr.fill(128); },
  });
  return class {
    currentTime = 0;
    sampleRate = 8000;
    state = 'running';
    destination = node();
    resume() { return Promise.resolve(); }
    createGain() { return node(); }
    createOscillator() { return node(); }
    createBiquadFilter() { return node(); }
    createAnalyser() { return node(); }
    createBufferSource() { return node(); }
    createBuffer(_c: number, len: number) { const data = new Float32Array(len); return { getChannelData: () => data }; }
  };
}

/** The parts of the JSDOM window this harness patches before toy scripts run. */
interface PatchableWindow {
  HTMLCanvasElement: { prototype: Record<string, unknown> };
  HTMLElement: { prototype: Record<string, unknown> };
  AudioContext: unknown;
  PocketPlay?: unknown;
}

/** Executes a toy document in an isolated JSDOM window and exercises its UI. */
async function runToy(html: string, opts: { bridge?: boolean } = {}): Promise<DomRun> {
  const modName = 'jsdom';
  const { JSDOM, VirtualConsole } = await import(/* @vite-ignore */ modName);
  const errors: string[] = [];
  const toasts: string[] = [];
  const storage = new Map<string, unknown>();
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e: Error) => {
    if (/Not implemented: navigation/.test(e.message)) return;
    errors.push(`jsdom: ${e.message}`);
  });
  vc.on('error', (...args: unknown[]) => errors.push(`console: ${args.map(String).join(' ')}`));
  const dom = new JSDOM(html, {
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(win: PatchableWindow) {
      win.HTMLCanvasElement.prototype.getContext = function () {
        return stubCanvasContext();
      };
      win.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,AAAA';
      win.HTMLElement.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, x: 0, y: 0, width: 360, height: 560, right: 360, bottom: 560 });
      win.AudioContext = fakeAudioContext();
      if (opts.bridge) {
        win.PocketPlay = {
          storage: {
            get: async (k: string) => storage.get(k),
            set: async (k: string, v: unknown) => { storage.set(k, v); },
            remove: async (k: string) => { storage.delete(k); },
            keys: async () => [...storage.keys()],
          },
          haptics: { impact() {} },
          toast: (m: string) => toasts.push(m),
          theme: { get: () => null },
          layout: { get: () => null },
          reportError: (e: unknown) => errors.push(`bridge: ${e instanceof Error ? e.stack ?? e.message : String(e)}`),
        };
      }
    },
  });
  const win = dom.window;
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const fire = (el: Element, type: string, x: number, y: number) =>
    el.dispatchEvent(new win.MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 }));

  await wait(60);
  const doc = win.document;
  // Interact with canvases: tap, drag-release, swipe.
  for (const c of Array.from(doc.querySelectorAll('canvas')) as Element[]) {
    fire(c, 'pointerdown', 180, 300);
    fire(c, 'pointerup', 180, 300);
    await wait(40);
    fire(c, 'pointerdown', 100, 420);
    fire(c, 'pointermove', 60, 470);
    fire(c, 'pointermove', 30, 500);
    fire(c, 'pointerup', 30, 500);
    fire(c, 'pointerdown', 200, 200);
    fire(c, 'pointermove', 260, 200);
    fire(c, 'pointerup', 260, 200);
  }
  for (const k of [' ', 'ArrowLeft', 'ArrowUp', 'f', 'x', 'a']) {
    win.dispatchEvent(new win.KeyboardEvent('keydown', { key: k, bubbles: true }));
    win.dispatchEvent(new win.KeyboardEvent('keyup', { key: k, bubbles: true }));
  }
  await wait(120);
  // Click every button, tab and mode pill (skip destructive restart until the end).
  const buttons = Array.from(doc.querySelectorAll('button')) as HTMLElement[];
  for (const b of buttons) {
    b.click();
    await wait(5);
  }
  const xy = doc.getElementById('mx-xy');
  if (xy) {
    fire(xy, 'pointerdown', 100, 100);
    fire(xy, 'pointermove', 200, 150);
    fire(xy, 'pointerup', 200, 150);
  }
  await wait(250);
  const finalHtml = doc.documentElement.outerHTML;
  win.close();
  return { errors, toasts, storage, html: finalHtml };
}

const ARCHETYPE_PROMPTS: Array<[string, string]> = [
  ['arcade', 'flappy bird + angry birds mashup game with high scores'],
  ['puzzle', 'playable 9x9 sudoku puzzle with notes'],
  ['physics', 'robot walker physics sandbox with springs'],
  ['music', 'drum machine beat sequencer with a synth'],
  ['art', 'mandala symmetry drawing toy'],
  ['timer', 'pomodoro focus timer with habit streaks'],
  ['converter', 'rpg dice roller and decision wheel'],
  ['study', 'spanish vocabulary flashcards quiz'],
];

// ---------------------------------------------------------------------------
// routeSkills
// ---------------------------------------------------------------------------

describe('SKILL_REGISTRY', () => {
  it('covers all 8 curated skills with guidelines', () => {
    const ids = Object.keys(SKILL_REGISTRY).sort();
    expect(ids).toEqual(['arcade-2d', 'audio-synth', 'canvas-art', 'mobile-os-ux', 'offline-vault', 'personal-customizer', 'physics-sandbox', 'utility-studio']);
    for (const s of Object.values(SKILL_REGISTRY)) {
      expect(s.guidelines.length).toBeGreaterThan(1);
      expect(s.keywords.length).toBeGreaterThan(0);
    }
  });
});

describe('routeSkills', () => {
  it('routes games and detects a flappy + slingshot mashup', () => {
    const r = routeSkills('flappy bird + angry birds');
    expect(r.category).toBe('game');
    expect(r.skills).toContain('arcade-2d');
    expect(r.skills).toContain('mobile-os-ux');
    expect(r.skills).toContain('personal-customizer');
    expect(r.traits.archetype).toBe('arcade');
    expect(r.traits.mechanics.slice(0, 2)).toEqual(['flappy', 'slingshot']);
    expect(r.traits.isMashup).toBe(true);
    expect(r.traits.suggestedTitle).toBe('Flappy Sling');
  });

  it('detects snake + shooter, dodger + gravity flip, brick breaker + shooter', () => {
    expect(routeSkills('snake + shooter').traits.mechanics).toEqual(['snake', 'shooter']);
    const flip = routeSkills('a dodge game where you flip gravity');
    expect(flip.traits.archetype).toBe('arcade');
    expect(flip.traits.mechanics).toEqual(expect.arrayContaining(['dodger', 'gravity-flip']));
    expect(routeSkills('brick breaker with lasers').traits.mechanics).toEqual(['brick-breaker', 'shooter']);
    expect(routeSkills('snake with obstacles').traits.mechanics).toEqual(['snake', 'obstacles']);
  });

  it('routes physics and robotics prompts', () => {
    const orbit = routeSkills('solar system orbit simulator');
    expect(orbit.category).toBe('physics');
    expect(orbit.skills).toContain('physics-sandbox');
    expect(orbit.traits.physicsSubject).toBe('orbit');
    expect(routeSkills('double pendulum chaos').traits.physicsSubject).toBe('pendulum');
    expect(routeSkills('spring robot that walks').traits.physicsSubject).toBe('walker');
    const sim = routeSkills('evolving creatures', 'ai-sim');
    expect(sim.category).toBe('ai-sim');
    expect(sim.traits.physicsSubject).toBe('walker');
  });

  it('routes music, art, timers, converters and flashcards', () => {
    const music = routeSkills('make me a piano keyboard');
    expect(music.category).toBe('music');
    expect(music.skills).toContain('audio-synth');
    expect(music.traits.audioSubject).toBe('piano');
    expect(routeSkills('808 drum machine').traits.audioSubject).toBe('drum');

    const art = routeSkills('pixel art painter');
    expect(art.category).toBe('art');
    expect(art.skills).toContain('canvas-art');
    expect(art.traits.artSubject).toBe('pixel');
    expect(routeSkills('glowing fluid painting').traits.artSubject).toBe('fluid');

    const timer = routeSkills('pomodoro timer');
    expect(timer.category).toBe('utility');
    expect(timer.traits.archetype).toBe('timer');
    expect(timer.skills).toContain('utility-studio');
    expect(timer.skills).toContain('offline-vault');
    expect(routeSkills('daily habit streak tracker').traits.timerSubject).toBe('habit');

    const dice = routeSkills('d20 dice roller for D&D');
    expect(dice.traits.archetype).toBe('converter');
    expect(dice.traits.converterSubject).toBe('dice');
    expect(routeSkills('unit converter for celsius and miles').traits.converterSubject).toBe('units');
    expect(routeSkills('decision wheel to pick dinner').traits.converterSubject).toBe('wheel');

    const study = routeSkills('french flashcards');
    expect(study.traits.archetype).toBe('study');
    expect(study.traits.studyTopic).toBe('French');
    expect(study.traits.suggestedTitle).toBe('French Flashcards');
  });

  it('routes puzzle prompts ("sodoku game", 2048, minesweeper, memory) to puzzle archetype instead of arcade', () => {
    const sodoku = routeSkills('sodoku game');
    expect(sodoku.category).toBe('game');
    expect(sodoku.traits.archetype).toBe('puzzle');
    expect(sodoku.traits.puzzleSubject).toBe('sudoku');
    expect(sodoku.traits.suggestedTitle).toBe('Sudoku 9×9');
    expect(sodoku.skills).toContain('utility-studio');

    expect(routeSkills('make me a 2048 tile game').traits).toMatchObject({ archetype: 'puzzle', puzzleSubject: '2048' });
    expect(routeSkills('minesweeper board').traits).toMatchObject({ archetype: 'puzzle', puzzleSubject: 'minesweeper' });
    expect(routeSkills('memory matching cards game').traits).toMatchObject({ archetype: 'puzzle', puzzleSubject: 'memory' });
  });

  it('extracts personalization traits', () => {
    const t = routeSkills("Alex's neon snake game with zen and turbo modes, move buttons to top, 2x speed, low gravity").traits;
    expect(t.creatorName).toBe('Alex');
    expect(t.paletteHint).toBe('midnight-neon');
    expect(t.customModes).toEqual(['Zen', 'Turbo']);
    expect(t.buttonLayoutHint).toBe('top');
    expect(t.speedMultiplier).toBe(2);
    expect(t.gravityMultiplier).toBe(0.5);

    const s = routeSkills('a space shooter for Sarah in light mode with slow-mo mode and floating controls on the right').traits;
    expect(s.creatorName).toBe('Sarah');
    expect(s.themeModeHint).toBe('light');
    expect(s.paletteHint).toBe('paper-daylight');
    expect(s.customModes).toContain('Slow-Mo');
    expect(s.buttonLayoutHint).toBe('floating-right');

    expect(routeSkills('brick breaker by Jordan, minimal ui, emerald theme').traits).toMatchObject({
      creatorName: 'Jordan', buttonLayoutHint: 'minimal', paletteHint: 'emerald-pulse',
    });
    expect(routeSkills('a dodger game called "Rocket Rain" with powerups').traits).toMatchObject({
      suggestedTitle: 'Rocket Rain', powerups: true,
    });
    expect(routeSkills('game with party mode and pro mode').traits.customModes).toEqual(['Party', 'Pro']);
    expect(routeSkills('pink pastel drawing app').traits.paletteHint).toBe('vapor-orchid');
    expect(routeSkills('fire themed flappy game').traits.paletteHint).toBe('solar-ember');
    expect(routeSkills('cobalt blue timer').traits.paletteHint).toBe('cyber-cobalt');
  });

  it('offers guided intake chips', () => {
    const chips = getGuidedIntakeChips('game');
    const labels = chips.map((c) => c.label);
    for (const l of ['Zen Mode', '2× Speed', 'Top Controls', 'Light Mode', 'Low Gravity', 'Neon Palette', 'Haptics + SFX']) {
      expect(labels).toContain(l);
    }
    expect(new Set(chips.map((c) => c.id)).size).toBe(chips.length);
    expect(getGuidedIntakeChips('art').map((c) => c.label)).toContain('Pixel Art');
    // Each chip's fragment is understood by the router.
    expect(routeSkills(`snake game, ${chips.find((c) => c.id === 'top-controls')!.promptFragment}`).traits.buttonLayoutHint).toBe('top');
    expect(routeSkills(`snake game, ${chips.find((c) => c.id === 'speed-2x')!.promptFragment}`).traits.speedMultiplier).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// synthesizeToy
// ---------------------------------------------------------------------------

describe('synthesizeToy', () => {
  it.each(ARCHETYPE_PROMPTS)('builds a safe, syntactically valid %s toy offline', async (archetype, prompt) => {
    const app = await synthesizeToy({ prompt });
    expect(app.versions).toHaveLength(1);
    expect(app.currentVersion).toBe(1);
    const v = app.versions[0];
    expect(readBlueprint(v.html)?.archetype).toBe(archetype);
    expect(v.html).toContain(`data-archetype="${archetype}"`);
    expect(v.sizeBytes).toBe(new TextEncoder().encode(v.html).length);
    expect(v.verificationScore).toBeGreaterThanOrEqual(90);
    expect(v.skillsUsed).toContain('mobile-os-ux');
    expectSafeAndValid(v.html);
    const report = verifyToyHtml(v.html);
    expect(report.passed).toBe(true);
    expect(report.errors).toEqual([]);
  });

  it('builds every arcade mashup without syntax or safety problems', async () => {
    for (const prompt of [
      'dodger + gravity flip', 'brick breaker + shooter', 'snake + shooter with obstacles and powerups',
      'slingshot game', 'space shooter + flappy + snake', 'flappy bird with rocks and lasers',
    ]) {
      const app = await synthesizeToy({ prompt });
      expectSafeAndValid(latestHtml(app));
    }
  });

  it('emits ordered progress stages', async () => {
    const events: BuildProgressEvent[] = [];
    await synthesizeToy({ prompt: 'orbit sandbox', onProgress: (e) => events.push(e) });
    const order = ['intake', 'skills', 'blueprint', 'synthesize', 'lint', 'verify', 'package', 'complete'];
    const seen = events.map((e) => e.stage).filter((s, i, a) => a.indexOf(s) === i);
    expect(seen).toEqual(order);
    const progress = events.map((e) => e.progress);
    expect([...progress].sort((a, b) => a - b)).toEqual(progress);
    expect(events[events.length - 1].progress).toBe(1);
    expect(events.find((e) => e.stage === 'skills')?.skills).toContain('physics-sandbox');
  });

  it('visibly applies palette, layout, creator and custom modes', async () => {
    for (const layout of ['top', 'bottom', 'floating-right', 'minimal'] as const) {
      const app = await synthesizeToy({
        prompt: 'snake game',
        customization: {
          buttonLayout: layout,
          creatorName: 'Maya',
          customModes: ['Zen', 'Hard', 'Party'],
          palette: { id: 'custom', name: 'Custom', primary: '#ff0066', secondary: '#00ffaa', bg: '#101010', surface: '#202020', text: '#fafafa', mode: 'dark' },
        },
      });
      const html = latestHtml(app);
      expect(html).toContain(`class="layout-${layout} `);
      expect(html).toContain(`.layout-${layout} .pp-controls`);
      expect(html).toContain('Made for Maya');
      expect(html).toContain('--pp-primary:#ff0066');
      expect(html).toContain('--pp-secondary:#00ffaa');
      expect(html).toContain('--pp-bg:#101010');
      for (const m of ['Classic', 'Zen', 'Hard', 'Party']) expect(html).toContain(`data-mode="${m}"`);
      expect(app.customization.buttonLayout).toBe(layout);
    }
  });

  it('derives customization from the prompt and escapes user text', async () => {
    const app = await synthesizeToy({ prompt: 'brick breaker for Leo with zen mode, emerald theme, buttons on top' });
    expect(app.customization).toMatchObject({ creatorName: 'Leo', buttonLayout: 'top', customModes: ['Zen'] });
    expect(app.customization.palette.id).toBe('emerald-pulse');
    expect(latestHtml(app)).toContain('--pp-primary:#34d399');

    const evil = await synthesizeToy({ prompt: 'timer', customization: { title: '</script><img src=x onerror=alert(1)>', creatorName: '<b>x</b>' } });
    const html = latestHtml(evil);
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;/script&gt;');
    expectSafeAndValid(html);
  });

  it('throws on remote provider failures by default and falls back only when allowOfflineFallback is true', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('connection refused'));
    vi.stubGlobal('fetch', fetchMock);
    try {
      await expect(
        synthesizeToy({
          prompt: 'pendulum lab',
          provider: { mode: 'ollama', endpoint: 'http://localhost:11434' },
        }),
      ).rejects.toThrow(/connection refused/);

      const events: BuildProgressEvent[] = [];
      const app = await synthesizeToy({
        prompt: 'pendulum lab',
        provider: { mode: 'ollama', endpoint: 'http://localhost:11434' },
        allowOfflineFallback: true,
        onProgress: (e) => events.push(e),
      });
      expect(fetchMock).toHaveBeenCalled();
      expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:11434/api/chat');
      expect(app.versions[0].changelog).toMatch(/builtin-smart/);
      expect(events.some((e) => e.stage === 'synthesize' && /built-in/.test(e.label))).toBe(true);
      expectSafeAndValid(latestHtml(app));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('auto-shims localStorage cleanly while hard-rejecting eval() on remote output', async () => {
    const good = '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width"><style>body{touch-action:manipulation}</style></head><body><script>window.PocketPlay && window.PocketPlay.reportError;</script></body></html>';
    const claudeFetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ content: [{ type: 'text', text: '```html\n' + good + '\n```' }], stop_reason: 'end_turn' }), { status: 200 }));
    vi.stubGlobal('fetch', claudeFetch);
    try {
      const app = await synthesizeToy({ prompt: 'tiny toy', provider: { mode: 'claude', apiKey: 'sk-test' } });
      const [url, init] = claudeFetch.mock.calls[0];
      expect(url).toBe('https://api.anthropic.com/v1/messages');
      expect(init.headers['x-api-key']).toBe('sk-test');
      expect(JSON.parse(init.body).system).toContain('window.PocketPlay');
      expect(latestHtml(app)).toContain('window.PocketPlay && window.PocketPlay.reportError');
      expect(isAiGeneratedHtml(latestHtml(app))).toBe(true);
      expect(readBlueprint(latestHtml(app))).toBeUndefined();
    } finally {
      vi.unstubAllGlobals();
    }

    // Raw localStorage inside remote LLM output is auto-shimmed rather than failing the build!
    const withLocalStorage = '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width"><style>body{touch-action:manipulation}</style></head><body><main>Saved</main><script>localStorage.setItem("a","b");</script></body></html>';
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: withLocalStorage } }] }), { status: 200 })));
    try {
      const app = await synthesizeToy({ prompt: 'sudoku scorer', provider: { mode: 'openai', apiKey: 'k' } });
      expect(latestHtml(app)).toContain('__pp_localStorage');
      expect(latestHtml(app)).toContain('<main>Saved</main>');
    } finally {
      vi.unstubAllGlobals();
    }

    // Hard sandbox escapes (eval) remain blocked and throw without silent fallback unless requested.
    const unsafeEval = '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width"></head><body><main>bad</main><script>eval("1+1");</script></body></html>';
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [{ message: { content: unsafeEval } }] }), { status: 200 })));
    try {
      await expect(
        synthesizeToy({ prompt: 'snake game', provider: { mode: 'openai', apiKey: 'k' } }),
      ).rejects.toThrow(/failed verification/);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('rejects a missing BYOK key by default and allows opt-in fallback with note', async () => {
    await expect(
      synthesizeToy({ prompt: 'drum machine', provider: { mode: 'gemini' } }),
    ).rejects.toThrow(/API key is required/);

    const app = await synthesizeToy({
      prompt: 'drum machine',
      provider: { mode: 'gemini' },
      allowOfflineFallback: true,
    });
    expect(app.versions[0].changelog).toMatch(/API key is required/);
    expectSafeAndValid(latestHtml(app));
  });
});

// ---------------------------------------------------------------------------
// runtime smoke tests (the generated toys actually run)
// ---------------------------------------------------------------------------

describe('generated toy runtime', () => {
  const SMOKE = [
    ...ARCHETYPE_PROMPTS.map(([, p]) => p),
    'sodoku game', '2048 sliding tile game', 'minesweeper game', 'memory matching cards',
    'dodger + gravity flip with meteors', 'brick breaker + shooter + dodge bombs', 'snake + shooter with obstacles and powerups',
    'slingshot targets game', 'space shooter + flappy + snake', 'orbit planets sandbox', 'double pendulum', 'bouncy balls',
    'jelly spring blobs', 'piano keys', 'theremin pad', 'pixel art', 'glow fluid painter', 'countdown timer',
    'habit tracker', 'unit converter', 'trivia quiz',
  ];
  it.each(SMOKE)('runs "%s" in a DOM without runtime errors', async (prompt) => {
    const app = await synthesizeToy({ prompt, customization: { customModes: ['Zen', 'Turbo', 'Wobble'] } });
    const run = await runToy(latestHtml(app), { bridge: true });
    expect(run.errors).toEqual([]);
  }, 20_000);

  it('works without the PocketPlay bridge (in-memory fallback)', async () => {
    const app = await synthesizeToy({ prompt: 'flappy bird + angry birds' });
    const run = await runToy(latestHtml(app), { bridge: false });
    expect(run.errors).toEqual([]);
  }, 20_000);

  it('persists through PocketPlay.storage', async () => {
    const app = await synthesizeToy({ prompt: 'spanish flashcards' });
    const run = await runToy(latestHtml(app), { bridge: true });
    expect(run.errors).toEqual([]);
    expect(run.storage.has('deck:Spanish')).toBe(true);
  }, 20_000);
});

// ---------------------------------------------------------------------------
// evolveToy
// ---------------------------------------------------------------------------

describe('cancellation', () => {
  it('rejects with AbortError instead of returning a toy when aborted', async () => {
    const aborted = new AbortController();
    aborted.abort();
    await expect(synthesizeToy({ prompt: 'snake game', signal: aborted.signal })).rejects.toMatchObject({
      name: 'AbortError',
    });

    const v1 = await synthesizeToy({ prompt: 'snake game' });
    const midway = new AbortController();
    const evolving = evolveToy(v1, 'light mode', {
      signal: midway.signal,
      onProgress: (e) => {
        if (e.stage === 'blueprint') midway.abort();
      },
    });
    await expect(evolving).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('does not fall back to the built-in engine when a provider call is cancelled', async () => {
    const controller = new AbortController();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(() => {
      controller.abort();
      return Promise.reject(new DOMException('aborted', 'AbortError'));
    });
    try {
      await expect(
        synthesizeToy({
          prompt: 'snake game',
          provider: { mode: 'ollama', endpoint: 'http://localhost:11434', model: 'x' },
          signal: controller.signal,
        }),
      ).rejects.toMatchObject({ name: 'AbortError' });
    } finally {
      fetchSpy.mockRestore();
    }
  });
});

describe('evolveToy', () => {
  it('creates v2 and v3 while keeping prior versions intact', async () => {
    const v1 = await synthesizeToy({ prompt: 'flappy bird + angry birds game' });
    const v1Snapshot = JSON.parse(JSON.stringify(v1.versions));

    const v2 = await evolveToy(v1, 'switch to light mode and move buttons to top');
    expect(v2.currentVersion).toBe(2);
    expect(v2.versions).toHaveLength(2);
    expect(v2.versions[0]).toEqual(v1Snapshot[0]);
    expect(v2.updatedAt).toBeGreaterThan(v1.updatedAt);
    expect(v2.customization.palette.mode).toBe('light');
    expect(v2.customization.buttonLayout).toBe('top');
    expect(latestHtml(v2)).toContain('class="layout-top ');
    expect(latestHtml(v2)).toContain('data-mode="light"');
    expect(v2.versions[1].changelog).toMatch(/top/);
    expect(v2.versions[1].sizeBytes).toBe(new TextEncoder().encode(v2.versions[1].html).length);
    expect(v2.versions[1].timestamp).toBeGreaterThan(v2.versions[0].timestamp);
    expect(v1.versions).toHaveLength(1); // input app not mutated
    expectSafeAndValid(latestHtml(v2));

    const v3 = await evolveToy(v2, 'add Zen mode and lower gravity');
    expect(v3.currentVersion).toBe(3);
    expect(v3.versions.map((v) => v.version)).toEqual([1, 2, 3]);
    expect(v3.versions[0]).toEqual(v1Snapshot[0]);
    expect(v3.versions[1]).toEqual(v2.versions[1]);
    expect(v3.customization.customModes).toContain('Zen');
    expect(latestHtml(v3)).toContain('data-mode="Zen"');
    expect(readBlueprint(latestHtml(v3))?.gravity).toBeLessThan(readBlueprint(latestHtml(v2))!.gravity);
    expect(v3.customization.buttonLayout).toBe('top'); // earlier evolutions persist
    expect(v3.versions[2].changelog).toMatch(/Zen/);
    expect(v3.versions[2].changelog).toMatch(/Gravity/);
    expect(v3.updatedAt).toBeGreaterThan(v2.updatedAt);
    expectSafeAndValid(latestHtml(v3));
  });

  it('renames, recolors, adds power-ups, speed and new mashup mechanics', async () => {
    const app = await synthesizeToy({ prompt: 'dodger game' });
    const next = await evolveToy(app, 'make it emerald green and rename to Bus Blast');
    expect(next.customization.title).toBe('Bus Blast');
    expect(next.customization.palette.id).toBe('emerald-pulse');
    expect(latestHtml(next)).toContain('<title>Bus Blast</title>');
    expect(readBlueprint(latestHtml(next))?.mechanics).toEqual(['dodger']);

    const more = await evolveToy(next, 'add powerups / double speed and add shooting');
    const bp = readBlueprint(latestHtml(more))!;
    expect(bp.powerups).toBe(true);
    expect(bp.speed).toBe(2);
    expect(bp.mechanics).toEqual(['dodger', 'shooter']);
    expect(more.versions).toHaveLength(3);
    expectSafeAndValid(latestHtml(more));
  });

  it('applies floating-right layout, creator badges and removes modes', async () => {
    const app = await synthesizeToy({ prompt: 'beat sequencer with zen and party modes' });
    expect(app.customization.customModes).toEqual(['Zen', 'Party']);
    const next = await evolveToy(app, 'floating controls on the right, made for Priya, remove party mode');
    expect(next.customization.buttonLayout).toBe('floating-right');
    expect(next.customization.creatorName).toBe('Priya');
    expect(next.customization.customModes).toEqual(['Zen']);
    const html = latestHtml(next);
    expect(html).toContain('class="layout-floating-right ');
    expect(html).toContain('Made for Priya');
    expect(html).not.toContain('data-mode="Party"');
  });

  it('switches archetype subjects (pixel art, pendulum, dice, french deck)', async () => {
    const art = await evolveToy(await synthesizeToy({ prompt: 'mandala art' }), 'switch to pixel art');
    expect(readBlueprint(latestHtml(art))?.artSubject).toBe('pixel');
    const phys = await evolveToy(await synthesizeToy({ prompt: 'bouncy balls physics' }), 'make it a pendulum');
    expect(readBlueprint(latestHtml(phys))?.physicsSubject).toBe('pendulum');
    const tool = await evolveToy(await synthesizeToy({ prompt: 'decision wheel' }), 'turn it into a dice roller');
    expect(readBlueprint(latestHtml(tool))?.converterSubject).toBe('dice');
    const study = await evolveToy(await synthesizeToy({ prompt: 'spanish flashcards' }), 'use french instead');
    expect(readBlueprint(latestHtml(study))?.studyTopic).toBe('French');
    expect(latestHtml(study)).toContain('bonjour');
  });

  it('records a refinement version even when nothing structured changed', async () => {
    const app = await synthesizeToy({ prompt: 'pomodoro timer' });
    const next = await evolveToy(app, 'make it feel more polished');
    expect(next.currentVersion).toBe(2);
    expect(next.versions[1].changelog).toMatch(/Refined build/);
  });
});

// ---------------------------------------------------------------------------
// providers
// ---------------------------------------------------------------------------

describe('providers', () => {
  it('injects skills, constraints and personalization into the system prompt', () => {
    const r = routeSkills('snake game for Kai');
    const prompt = buildSkillSystemPrompt('snake game for Kai', r.skills, {
      title: 'Snake Trail', icon: '🐍', badgeColor: '#fff', buttonLayout: 'top', creatorName: 'Kai', customModes: ['Zen'],
      palette: { id: 'x', name: 'X', primary: '#111111', secondary: '#222222', bg: '#000000', surface: '#333333', text: '#ffffff', mode: 'dark' },
    }, { storage: true, audio: true, haptics: true, canvas: true, motion: false });
    expect(prompt).toContain('Arcade 2D');
    expect(prompt).toContain('Never use localStorage');
    expect(prompt).toContain('Made for Kai');
    expect(prompt).toContain('layout-top');
    expect(prompt).toContain('--pp-primary:#111111');
    expect(prompt).toContain('Classic, Zen');
  });

  it('extracts HTML from fenced or chatty model output', () => {
    expect(extractHtmlFromModelOutput('Sure!\n```html\n<!DOCTYPE html><html></html>\n```\nEnjoy')).toBe('<!DOCTYPE html><html></html>');
    expect(extractHtmlFromModelOutput('Here: <html><body>x</body></html> done')).toBe('<html><body>x</body></html>');
  });

  it('calls Pollinations with compact prompt, surfaces 402/length errors, and avoids burning a retry call', async () => {
    const compact = buildCompactPollinationsPrompt('sodoku game', {
      title: 'Sudoku 9×9', icon: '🔢', badgeColor: '#22d3ee', buttonLayout: 'bottom', creatorName: 'Xayn', customModes: ['Hard'],
      palette: { id: 'midnight-neon', name: 'Midnight Neon', primary: '#22d3ee', secondary: '#a855f7', bg: '#090d1a', surface: '#11182c', text: '#f8fafc', mode: 'dark' },
    });
    expect(compact.length).toBeLessThan(850);
    expect(compact).toContain('HARD LIMIT');
    expect(compact).toContain('Made for Xayn');

    const good = '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter"><style>body{touch-action:manipulation}</style></head><body><main>Poll</main><script>window.PocketPlay && window.PocketPlay.reportError;</script></body></html>';
    const pollFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ message: { content: good }, finish_reason: 'stop' }] }), { status: 200 }),
    );
    vi.stubGlobal('fetch', pollFetch);
    try {
      const app = await synthesizeToy({ prompt: 'color matcher', provider: { mode: 'pollinations' } });
      expect(pollFetch).toHaveBeenCalledTimes(1);
      const [url, init] = pollFetch.mock.calls[0];
      expect(url).toBe('https://text.pollinations.ai/openai');
      expect(init.headers['Authorization']).toBeUndefined();
      const body = JSON.parse(init.body);
      expect(body.model).toBe('openai');
      expect(body.messages[0].content).toContain('HARD LIMIT');
      expect(latestHtml(app)).not.toContain('fonts.googleapis.com');
      expect(latestHtml(app)).toContain('<main>Poll</main>');
      expect(app.versions[0].changelog).toContain('Built with Free Open AI (Pollinations)');
    } finally {
      vi.unstubAllGlobals();
    }

    // 402 cooldown surfaces clearly and never silently triggers an instant retry.
    const rateFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { message: 'Free limit reached. Retry after 22s' } }), { status: 402 }),
    );
    vi.stubGlobal('fetch', rateFetch);
    try {
      await expect(
        synthesizeToy({ prompt: 'sodoku game', provider: { mode: 'pollinations' } }),
      ).rejects.toThrow(/Retry after 22s/);
      expect(rateFetch).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }

    // Truncated finish_reason='length' throws cleanly instead of looping.
    const truncFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ choices: [{ message: { content: '<!DOCTYPE html><html><body><div>cut' }, finish_reason: 'length' }] }),
        { status: 200 },
      ),
    );
    vi.stubGlobal('fetch', truncFetch);
    try {
      await expect(
        synthesizeToy({ prompt: 'sodoku game', provider: { mode: 'pollinations' } }),
      ).rejects.toThrow(/1,500-token anonymous cap/);
      expect(truncFetch).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('calls OpenRouter with Bearer token, HTTP-Referer, X-Title, and default qwen/qwen3-coder:free model', async () => {
    const good = '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width"><style>body{touch-action:manipulation}</style></head><body><main>OR</main><script>window.PocketPlay && window.PocketPlay.reportError;</script></body></html>';
    const orFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ message: { content: good } }] }), { status: 200 }),
    );
    vi.stubGlobal('fetch', orFetch);
    try {
      const app = await synthesizeToy({
        prompt: 'rhythm tapper',
        provider: { mode: 'openrouter', apiKey: 'sk-or-v1-test' },
      });
      expect(orFetch).toHaveBeenCalledTimes(1);
      const [url, init] = orFetch.mock.calls[0];
      expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
      expect(init.headers['Authorization']).toBe('Bearer sk-or-v1-test');
      expect(init.headers['X-Title']).toBe('PocketPlay OS');
      expect(init.headers['HTTP-Referer']).toBeTruthy();
      expect(JSON.parse(init.body).model).toBe('qwen/qwen3-coder:free');
      expect(latestHtml(app)).toContain('<main>OR</main>');
      expect(app.versions[0].changelog).toContain('Built with OpenRouter');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('performs 1 targeted self-repair retry on remote providers (e.g. OpenRouter) when verification fails', async () => {
    const broken = '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width"></head><body><main>Broken</main><script>eval("1+1");</script></body></html>';
    const fixed = '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width"><style>body{touch-action:manipulation}</style></head><body><main>Fixed!</main><script>window.PocketPlay && window.PocketPlay.storage.set("x", "1"); window.PocketPlay && window.PocketPlay.reportError;</script></body></html>';
    const retryFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ choices: [{ message: { content: broken } }] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ choices: [{ message: { content: fixed } }] }), { status: 200 }));
    vi.stubGlobal('fetch', retryFetch);
    try {
      const app = await synthesizeToy({ prompt: 'clicker', provider: { mode: 'openrouter', apiKey: 'sk-or-v1-test' } });
      expect(retryFetch).toHaveBeenCalledTimes(2);
      const secondBody = JSON.parse(retryFetch.mock.calls[1][1].body);
      expect(secondBody.messages[1].content).toContain('eval');
      expect(latestHtml(app)).toContain('<main>Fixed!</main>');
      expect(app.versions[0].changelog).toContain('self-repair retry');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('supports Puter Free AI with both normalized string and array content formats', async () => {
    const html1 = '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width"><style>body{touch-action:manipulation}</style></head><body><main>Sudoku</main><script>window.PocketPlay && window.PocketPlay.reportError;</script></body></html>';
    const chatStr = vi.fn().mockResolvedValue({ message: { content: html1 } });
    vi.stubGlobal('puter', { ai: { chat: chatStr } });
    try {
      const app = await synthesizeToy({
        prompt: 'sodoku game',
        provider: { mode: 'puter', model: 'claude-sonnet-4' },
      });
      expect(chatStr).toHaveBeenCalledTimes(1);
      expect(chatStr.mock.calls[0][1]).toEqual({ model: 'claude-sonnet-4', stream: false });
      expect(latestHtml(app)).toContain('<main>Sudoku</main>');
      expect(app.versions[0].changelog).toContain('Built with Puter Free AI');
    } finally {
      vi.unstubAllGlobals();
    }

    const html2 = html1.replace('<main>Sudoku</main>', '<main>ArrayPuter</main>');
    const chatArr = vi.fn().mockResolvedValue({
      message: { content: [{ type: 'text', text: html2.slice(0, 40) }, { type: 'text', text: html2.slice(40) }] },
    });
    vi.stubGlobal('puter', { ai: { chat: chatArr } });
    try {
      const app = await synthesizeToy({ prompt: '2048 game', provider: { mode: 'puter' } });
      expect(latestHtml(app)).toContain('<main>ArrayPuter</main>');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('auto-repairs external <link href> in verifyToyHtml while still blocking external <script src>', () => {
    const withLink = '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk"></head><body><script>window.PocketPlay;</script></body></html>';
    const linkReport = verifyToyHtml(withLink);
    expect(linkReport.passed).toBe(true);
    expect(linkReport.errors).toEqual([]);
    expect(linkReport.autoRepaired).toBe(true);
    expect(linkReport.html).not.toContain('fonts.googleapis.com');

    const withScript = '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width"><script src="https://evil.example/a.js"></script></head><body><script>window.PocketPlay;</script></body></html>';
    const scriptReport = verifyToyHtml(withScript);
    expect(scriptReport.passed).toBe(false);
    expect(scriptReport.errors.join(' ')).toMatch(/external script/i);
  });

  it('resolves optional .env.local keys cleanly without overriding explicit user keys', () => {
    const env = {
      VITE_OPENROUTER_API_KEY: 'sk-or-env',
      VITE_GEMINI_API_KEY: 'AIza-env',
      VITE_ANTHROPIC_API_KEY: 'sk-ant-env',
      VITE_OPENAI_API_KEY: 'sk-openai-env',
    };
    expect(getEnvApiKeyForMode('openrouter', env)).toBe('sk-or-env');
    expect(getEnvApiKeyForMode('pollinations', env)).toBeUndefined();
    expect(getPreferredEnvProviderConfig(env)).toEqual({
      mode: 'openrouter',
      apiKey: 'sk-or-env',
      model: 'qwen/qwen3-coder:free',
    });
    expect(getPreferredEnvProviderConfig({ VITE_GEMINI_API_KEY: 'AIza-only' })).toEqual({
      mode: 'gemini',
      apiKey: 'AIza-only',
      model: 'gemini-2.5-flash',
    });

    // Auto-populates missing key from env
    expect(resolveEffectiveProviderConfig({ mode: 'claude' }, env)).toEqual({
      mode: 'claude',
      apiKey: 'sk-ant-env',
      model: 'claude-sonnet-4-5',
    });
    // Preserves explicit user-entered key in Settings
    expect(resolveEffectiveProviderConfig({ mode: 'claude', apiKey: 'user-key', model: 'claude-opus-4-5' }, env)).toEqual({
      mode: 'claude',
      apiKey: 'user-key',
      model: 'claude-opus-4-5',
    });
  });

  it('derives accurate domain titles and semantic icons for arbitrary apps without Dodge Rush fallback', async () => {
    expect(deriveTitleFromPrompt('make me a pdf reader with dark mode')).toBe('PDF Reader');
    expect(deriveTitleFromPrompt('build me a chess game for Xayn')).toBe('Chess Game');
    expect(deriveTitleFromPrompt('create an expense tracker with monthly charts')).toBe('Expense Tracker');
    expect(deriveTitleFromPrompt('markdown notes app')).toBe('Markdown Notes');
    expect(deriveTitleFromPrompt('tic tac toe')).toBe('Tic Tac Toe');

    const cases: Array<[string, string, string, string]> = [
      ['make me a pdf reader', 'PDF Reader', 'file-text', 'utility'],
      ['make me a chess game', 'Chess Game', 'crown', 'game'],
      ['expense tracker with charts', 'Expense Tracker', 'wallet', 'utility'],
      ['markdown notes app', 'Markdown Notes', 'file-text', 'utility'],
      ['tic tac toe', 'Tic Tac Toe', 'grid', 'game'],
    ];
    for (const [prompt, expectedTitle, expectedIcon, expectedCategory] of cases) {
      const r = routeSkills(prompt);
      expect(r.traits.matchedKnownArchetype).toBe(false);
      expect(r.traits.suggestedTitle).toBe(expectedTitle);
      expect(r.traits.suggestedTitle).not.toBe('Dodge Rush');
      expect(r.traits.suggestedIcon).toBe(expectedIcon);
      expect(r.category).toBe(expectedCategory);
      expect(r.skills).not.toContain('arcade-2d');
    }

    expect(inferIconFromPrompt('pomodoro timer', 'timer', true)).toBe('timer');
    expect(extractTitleFromHtml('<title>LedgerFlow Tracker</title>')).toBe('LedgerFlow Tracker');
    expect(extractTitleFromHtml('<title>Untitled</title>')).toBeUndefined();
    expect(extractTitleFromHtml('<title>Dodge Rush</title>')).toBeUndefined();

    // Remote AI HTML preserves custom code cleanly on Customize and blocks destructive offline evolve
    const customPdfHtml =
      '<!DOCTYPE html><html data-theme-mode="dark" data-button-layout="bottom"><head><title>Custom PDF</title><meta name="viewport" content="width=device-width"><style>:root{--pp-primary:#ff6d5a;--pp-bg:#141519;}body{touch-action:manipulation}</style></head><body><main id="pdf-viewer">Reader Ready</main><script>window.PocketPlay && window.PocketPlay.reportError;</script></body></html>';
    const pdfFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ message: { content: customPdfHtml }, finish_reason: 'stop' }] }), {
        status: 200,
      }),
    );
    vi.stubGlobal('fetch', pdfFetch);
    try {
      const pdfApp = await synthesizeToy({
        prompt: 'make me a pdf reader',
        provider: { mode: 'pollinations' },
      });
      expect(pdfApp.customization.title).toBe('PDF Reader');
      expect(pdfApp.customization.icon).toBe('file-text');
      expect(pdfApp.versions[0].changelog).not.toContain('Dodger');
      expect(isAiGeneratedHtml(latestHtml(pdfApp))).toBe(true);
      expect(readBlueprint(latestHtml(pdfApp))).toBeUndefined();

      const patched = patchCustomAppHtml(latestHtml(pdfApp), {
        ...pdfApp.customization,
        title: 'My PDF Pro',
        buttonLayout: 'top',
      });
      expect(patched).toContain('<title>My PDF Pro</title>');
      expect(patched).toContain('id="pdf-viewer"');
      expect(patched).toContain('data-button-layout="top"');

      await expect(
        evolveToy(pdfApp, 'add dark theme', { provider: { mode: 'builtin-smart' } }),
      ).rejects.toThrow(/built with live AI/i);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('origin labelling and engine config', () => {
  it('labels template, model and imported documents differently', async () => {
    const app = await synthesizeToy({ prompt: 'neon dodger arcade game' });
    expect(describeHtmlOrigin(latestHtml(app))).toBe('template');
    expect(describeHtmlOrigin('<html><head><meta name="pp-origin" content="ai"></head><body></body></html>')).toBe('ai');
    expect(describeHtmlOrigin('<html><body>hello</body></html>')).toBe('custom');
  });

  it('never passes an icon name to the engines as display text', () => {
    const route = routeSkills('a budget tracker app with charts');
    const bp = blueprintFromTraits(route.traits);
    const base = {
      title: 'Budget Tracker', icon: 'wallet', badgeColor: '#fff', buttonLayout: 'bottom' as const, customModes: [],
      palette: { id: 'x', name: 'x', primary: '#ff6d5a', secondary: '#818cf8', bg: '#141519', surface: '#1e2027', text: '#f3f4f6', mode: 'dark' as const },
    };
    const cfgOf = (html: string) => JSON.parse(/var PP_CFG = (.*?);<\/script>/.exec(html)![1]) as { icon: string };
    expect(cfgOf(renderToyHtml(bp, base)).icon).toBe('');
    expect(cfgOf(renderToyHtml(bp, { ...base, icon: '🚀' })).icon).toBe('🚀');
  });
});

