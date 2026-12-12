import {
  PRESET_PALETTES,
  type BuildProgressEvent,
  type ProviderConfig,
  type SkillId,
  type ThemePalette,
  type ToyApp,
  type ToyCapabilities,
  type ToyCategory,
  type ToyCustomization,
  type ToyVersion,
  type VerificationReport,
} from '../types/os';
import { generateWithProvider, isRemoteProvider, PROVIDER_DISPLAY_NAMES } from './providers';
import { resolveEffectiveProviderConfig } from '../config/envKeys';
import { verifyAndRepairToy } from '../runtime/verifier';
import {
  SKILL_REGISTRY,
  archetypeToCategory,
  detectArtSubject,
  detectAudioSubject,
  detectConverterSubject,
  detectMechanics,
  detectPhysicsSubject,
  detectPuzzleSubject,
  detectStudyTopic,
  detectTimerSubject,
  extractTraits,
  routeSkills,
  type ArcadeMechanic,
  type ArtSubject,
  type AudioSubject,
  type ConverterSubject,
  type ExtractedTraits,
  type PhysicsSubject,
  type PuzzleSubject,
  type TimerSubject,
  type ToyArchetype,
} from './skills';
import {
  ARCADE_JS,
  ART_JS,
  CONVERTER_JS,
  MUSIC_JS,
  PHYSICS_JS,
  PUZZLE_JS,
  RUNTIME_JS,
  STUDY_JS,
  TIMER_JS,
} from './iframe-runtime';

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

/**
 * Everything the offline builder needs to deterministically re-render a toy.
 * Embedded in each generated document as `<meta name="pp-blueprint">` so
 * `evolveToy` can patch it without re-guessing from the original prompt.
 */
export interface ToyBlueprint {
  archetype: ToyArchetype;
  mechanics: ArcadeMechanic[];
  gravity: number;
  speed: number;
  powerups: boolean;
  puzzleSubject?: PuzzleSubject;
  physicsSubject?: PhysicsSubject;
  audioSubject?: AudioSubject;
  artSubject?: ArtSubject;
  timerSubject?: TimerSubject;
  converterSubject?: ConverterSubject;
  studyTopic?: string;
}

export interface SynthesizeRequest {
  prompt: string;
  categoryHint?: ToyCategory;
  customization?: Partial<ToyCustomization>;
  provider?: ProviderConfig;
  /** When false (default), remote provider failures propagate instead of silently falling back to offline templates. */
  allowOfflineFallback?: boolean;
  onProgress?: (e: BuildProgressEvent) => void;
  /** Cancels the build; the promise then rejects with an `AbortError`. */
  signal?: AbortSignal;
}

export interface EvolveOptions {
  provider?: ProviderConfig;
  /** When false (default), remote provider failures propagate instead of silently falling back to offline templates. */
  allowOfflineFallback?: boolean;
  onProgress?: (e: BuildProgressEvent) => void;
  /** Cancels the evolution; the promise then rejects with an `AbortError`. */
  signal?: AbortSignal;
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round2 = (v: number) => Math.round(v * 100) / 100;

function escHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const LINE_SEP = new RegExp(String.fromCharCode(0x2028), 'g');
const PARA_SEP = new RegExp(String.fromCharCode(0x2029), 'g');

/** JSON safe to inline inside a <script> element. */
function inlineJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(LINE_SEP, '\\u2028')
    .replace(PARA_SEP, '\\u2029');
}

function safeColor(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  const v = value.trim();
  if (/^#[0-9a-f]{3,8}$/i.test(v)) return v;
  if (/^(?:rgb|rgba|hsl|hsla)\([0-9.,%\s/a-z-]+\)$/i.test(v)) return v;
  return fallback;
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'toy';
}

function makeId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return `toy_${c.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  return `toy_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

function byteLength(s: string): number {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(s).length;
  let n = 0;
  for (const ch of s) {
    const cp = ch.codePointAt(0) ?? 0;
    n += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
  }
  return n;
}

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

// ---------------------------------------------------------------------------
// Palette helpers
// ---------------------------------------------------------------------------

function hexToRgb(hex: string): [number, number, number] | undefined {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-f]{6}/i.test(h)) return undefined;
  const n = parseInt(h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a: string, b: string, t: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  if (!ca || !cb) return a;
  const out = ca.map((v, i) => Math.round(v + (cb[i] - v) * t));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function preset(id: string): ThemePalette {
  return { ...(PRESET_PALETTES.find((p) => p.id === id) ?? PRESET_PALETTES[0]) };
}

function toLightVariant(p: ThemePalette): ThemePalette {
  return {
    id: `${p.id}-light`,
    name: `${p.name} Light`,
    primary: mix(p.primary, '#000000', 0.28),
    secondary: mix(p.secondary, '#000000', 0.25),
    bg: mix(p.primary, '#ffffff', 0.94),
    surface: '#ffffff',
    text: mix(p.primary, '#0b1020', 0.88),
    mode: 'light',
  };
}

function toDarkVariant(p: ThemePalette): ThemePalette {
  return {
    id: `${p.id}-dark`,
    name: `${p.name} Dark`,
    primary: mix(p.primary, '#ffffff', 0.2),
    secondary: mix(p.secondary, '#ffffff', 0.2),
    bg: mix(p.primary, '#05070f', 0.92),
    surface: mix(p.primary, '#0d1222', 0.86),
    text: '#f8fafc',
    mode: 'dark',
  };
}

/**
 * Resolves palette hints ("emerald", "light mode", "pink light mode") on top
 * of the current palette.
 */
export function resolvePalette(
  hint: string | undefined,
  modeHint: 'dark' | 'light' | undefined,
  current: ThemePalette,
): ThemePalette {
  let base = hint ? preset(hint) : { ...current };
  if (modeHint && base.mode !== modeHint) {
    if (modeHint === 'light') base = hint && hint !== 'paper-daylight' ? toLightVariant(base) : preset('paper-daylight');
    else base = hint ? toDarkVariant(base) : preset('midnight-neon');
  }
  return base;
}

const DEFAULT_PALETTE: Record<ToyArchetype, string> = {
  arcade: 'midnight-neon',
  puzzle: 'midnight-neon',
  physics: 'cyber-cobalt',
  music: 'vapor-orchid',
  art: 'solar-ember',
  timer: 'emerald-pulse',
  converter: 'cyber-cobalt',
  study: 'paper-daylight',
};

// ---------------------------------------------------------------------------
// Blueprint & customization
// ---------------------------------------------------------------------------

export function blueprintFromTraits(t: ExtractedTraits): ToyBlueprint {
  return {
    archetype: t.archetype,
    mechanics: t.archetype === 'arcade' ? [...t.mechanics] : [],
    gravity: round2(clamp(t.gravityMultiplier, 0.1, 3)),
    speed: round2(clamp(t.speedMultiplier, 0.25, 4)),
    powerups: t.powerups,
    puzzleSubject: t.puzzleSubject,
    physicsSubject: t.physicsSubject,
    audioSubject: t.audioSubject,
    artSubject: t.artSubject,
    timerSubject: t.timerSubject,
    converterSubject: t.converterSubject,
    studyTopic: t.studyTopic,
  };
}

const MECHANIC_LABEL: Record<ArcadeMechanic, string> = {
  flappy: 'Flappy', slingshot: 'Slingshot', dodger: 'Dodger', 'brick-breaker': 'Brick Breaker', snake: 'Snake',
  shooter: 'Shooter', 'gravity-flip': 'Gravity Flip', obstacles: 'Obstacles',
};

const PUZZLE_LABEL: Record<PuzzleSubject, string> = {
  sudoku: 'Sudoku 9×9',
  '2048': '2048 merge puzzle',
  minesweeper: 'Minesweeper',
  memory: 'Memory match cards',
};

export function describeBlueprint(bp: ToyBlueprint): string {
  switch (bp.archetype) {
    case 'arcade':
      return bp.mechanics.length > 1
        ? `${bp.mechanics.map((m) => MECHANIC_LABEL[m]).join(' × ')} mashup`
        : `${MECHANIC_LABEL[bp.mechanics[0] ?? 'dodger']} arcade`;
    case 'puzzle': return PUZZLE_LABEL[bp.puzzleSubject ?? 'sudoku'];
    case 'physics': return `${bp.physicsSubject ?? 'gravity'} physics sandbox`;
    case 'music': return `${bp.audioSubject ?? 'beat'} synth & sequencer`;
    case 'art': return `${bp.artSubject ?? 'mandala'} art studio`;
    case 'timer': return bp.timerSubject === 'habit' ? 'habit streak tracker' : `${bp.timerSubject ?? 'pomodoro'} timer`;
    case 'converter': return bp.converterSubject === 'units' ? 'unit converter & calculator' : `${bp.converterSubject ?? 'wheel'} decision tool`;
    case 'study': return `${bp.studyTopic ?? 'custom'} flashcards & quiz`;
  }
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function buildCustomization(
  prompt: string,
  t: ExtractedTraits,
  matchedKnownArchetype: boolean,
  override?: Partial<ToyCustomization>,
): ToyCustomization {
  const palette = resolvePalette(t.paletteHint, t.themeModeHint, preset(DEFAULT_PALETTE[t.archetype]));
  const subtitle = matchedKnownArchetype
    ? capitalize(describeBlueprint(blueprintFromTraits(t)))
    : prompt.trim().slice(0, 44) || 'Custom AI App';
  const base: ToyCustomization = {
    title: t.suggestedTitle,
    subtitle,
    icon: t.suggestedIcon,
    badgeColor: palette.primary,
    palette,
    buttonLayout: t.buttonLayoutHint ?? 'bottom',
    creatorName: t.creatorName,
    customModes: [...t.customModes],
  };
  const merged: ToyCustomization = { ...base, ...stripUndefined(override ?? {}) };
  merged.palette = { ...merged.palette };
  merged.customModes = [...(merged.customModes ?? [])];
  if (!override?.badgeColor) merged.badgeColor = merged.palette.primary;
  return merged;
}

function stripUndefined<T extends object>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const k of Object.keys(obj) as Array<keyof T>) if (obj[k] !== undefined) out[k] = obj[k];
  return out;
}

function capabilitiesFor(skills: SkillId[]): ToyCapabilities {
  const caps: ToyCapabilities = { storage: false, audio: false, haptics: false, canvas: false, motion: false };
  for (const id of skills) {
    const d = SKILL_REGISTRY[id].defaultCapabilities;
    for (const k of Object.keys(d) as Array<keyof ToyCapabilities>) caps[k] = caps[k] || !!d[k];
  }
  return caps;
}

function skillsForBlueprint(bp: ToyBlueprint, prior: SkillId[] = []): SkillId[] {
  const archetypeSkill: Record<ToyArchetype, SkillId> = {
    arcade: 'arcade-2d', puzzle: 'utility-studio', physics: 'physics-sandbox', music: 'audio-synth', art: 'canvas-art',
    timer: 'utility-studio', converter: 'utility-studio', study: 'utility-studio',
  };
  const list: SkillId[] = ['mobile-os-ux', 'personal-customizer', archetypeSkill[bp.archetype]];
  if (bp.archetype === 'arcade' || bp.archetype === 'puzzle' || bp.archetype === 'timer') list.push('audio-synth');
  if (bp.archetype !== 'physics' && bp.archetype !== 'art') list.push('offline-vault');
  for (const s of prior) if (!list.includes(s)) list.push(s);
  return list;
}

// ---------------------------------------------------------------------------
// Study decks
// ---------------------------------------------------------------------------

const STUDY_DECKS: Record<string, Array<[string, string]>> = {
  Spanish: [['hola', 'hello'], ['gracias', 'thank you'], ['por favor', 'please'], ['agua', 'water'], ['perro', 'dog'], ['gato', 'cat'], ['casa', 'house'], ['libro', 'book'], ['amigo', 'friend'], ['rojo', 'red']],
  French: [['bonjour', 'hello'], ['merci', 'thank you'], ["s'il vous plaît", 'please'], ['eau', 'water'], ['chien', 'dog'], ['chat', 'cat'], ['maison', 'house'], ['livre', 'book'], ['ami', 'friend'], ['rouge', 'red']],
  German: [['hallo', 'hello'], ['danke', 'thank you'], ['bitte', 'please'], ['Wasser', 'water'], ['Hund', 'dog'], ['Katze', 'cat'], ['Haus', 'house'], ['Buch', 'book']],
  Japanese: [['こんにちは (konnichiwa)', 'hello'], ['ありがとう (arigatō)', 'thank you'], ['水 (mizu)', 'water'], ['犬 (inu)', 'dog'], ['猫 (neko)', 'cat'], ['本 (hon)', 'book'], ['友達 (tomodachi)', 'friend'], ['赤 (aka)', 'red']],
  Capitals: [['France', 'Paris'], ['Japan', 'Tokyo'], ['Kenya', 'Nairobi'], ['Brazil', 'Brasília'], ['Canada', 'Ottawa'], ['Australia', 'Canberra'], ['Egypt', 'Cairo'], ['Norway', 'Oslo'], ['India', 'New Delhi'], ['Peru', 'Lima']],
  Chemistry: [['H', 'Hydrogen'], ['O', 'Oxygen'], ['Na', 'Sodium'], ['Fe', 'Iron'], ['Au', 'Gold'], ['Ag', 'Silver'], ['K', 'Potassium'], ['C', 'Carbon'], ['He', 'Helium'], ['Cu', 'Copper']],
  Math: [['7 × 8', '56'], ['6 × 7', '42'], ['9 × 9', '81'], ['12 × 11', '132'], ['8 × 6', '48'], ['15% of 80', '12'], ['√144', '12'], ['2^10', '1024'], ['3³', '27'], ['½ + ¼', '¾']],
  Coding: [['Add to the end of an array', 'push()'], ['Remove the last array item', 'pop()'], ['Strict equality operator', '==='], ['Declare a constant', 'const'], ['Turn JSON text into an object', 'JSON.parse()'], ['Length of a string s', 's.length'], ['Run code later (ms)', 'setTimeout()'], ['Loop over array values', 'for…of']],
  Space: [['Largest planet', 'Jupiter'], ['Closest planet to the Sun', 'Mercury'], ['Red planet', 'Mars'], ['Our galaxy', 'Milky Way'], ['Planet with famous rings', 'Saturn'], ['Nearest star to Earth', 'The Sun'], ['Earth’s natural satellite', 'The Moon'], ['Hottest planet', 'Venus']],
  Biology: [['Powerhouse of the cell', 'Mitochondria'], ['Molecule carrying genetic code', 'DNA'], ['Largest human organ', 'Skin'], ['Plants make food by…', 'Photosynthesis'], ['Number of human chromosomes', '46'], ['Red blood cells carry…', 'Oxygen']],
  General: [['Largest ocean', 'Pacific'], ['Fastest land animal', 'Cheetah'], ['Hardest natural substance', 'Diamond'], ['Water boils at (°C)', '100'], ['Number of continents', '7'], ['Largest mammal', 'Blue whale'], ['Author of Hamlet', 'Shakespeare'], ['Speed of light (km/s)', '≈ 300,000']],
};

// ---------------------------------------------------------------------------
// HTML rendering
// ---------------------------------------------------------------------------

interface ArchetypeParts {
  css: string;
  stage: string;
  controls: string;
  script: string;
  cfg: Record<string, unknown>;
}

function btn(act: string, ico: string, label: string, cls = '', extra = ''): string {
  return `<button class="pp-btn${cls ? ` ${cls}` : ''}" data-act="${act}"${extra} aria-label="${escHtml(label)}"><span class="pp-ico">${ico}</span><span class="pp-lbl">${escHtml(label)}</span></button>`;
}

function slider(id: string, label: string, min: number, max: number, step: number, value: number): string {
  return `<label class="pp-slider"><span>${escHtml(label)}</span><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${escHtml(label)}"></label>`;
}

const MECHANIC_HINT: Record<ArcadeMechanic, string> = {
  flappy: 'Tap / Space to flap',
  slingshot: 'Drag back & release to sling',
  dodger: 'Slide or ←/→ to dodge',
  'brick-breaker': 'Slide the paddle · tap to launch',
  snake: 'Swipe or arrow keys to steer',
  shooter: 'Auto-fire · slide to aim',
  'gravity-flip': 'Tap / F flips gravity',
  obstacles: 'Avoid the rocks',
};

function arcadeParts(bp: ToyBlueprint): ArchetypeParts {
  const mechanics = bp.mechanics.length ? bp.mechanics : (['dodger'] as ArcadeMechanic[]);
  const primary = mechanics[0];
  const hint = mechanics.map((m) => MECHANIC_HINT[m]).filter((h, i, a) => a.indexOf(h) === i).join(' · ');
  const controls = [
    btn('pause', '⏯', 'Pause', 'primary'),
    btn('restart', '↻', 'Restart'),
    mechanics.includes('gravity-flip') ? btn('flip', '🔃', 'Flip') : '',
    primary === 'snake'
      ? btn('left', '◀', 'Left') + btn('up', '▲', 'Up') + btn('down', '▼', 'Down') + btn('right', '▶', 'Right')
      : '',
    btn('sound', '🔊', 'Sound'),
  ].join('');
  return {
    css: '',
    stage: '<canvas id="pp-canvas" role="img" aria-label="Game canvas"></canvas>',
    controls,
    script: ARCADE_JS,
    cfg: { game: { primary, mechanics, powerups: bp.powerups, hint } },
  };
}

function physicsParts(bp: ToyBlueprint): ArchetypeParts {
  const subject = bp.physicsSubject ?? 'gravity';
  const controls = [
    btn('pause', '⏯', 'Pause', 'primary'),
    btn('spawn', '＋', 'Spawn'),
    subject === 'orbit' ? btn('well', '🕳️', 'Well') : '',
    btn('trails', '〰️', 'Trails', 'on'),
    btn('clear', '🧹', 'Clear'),
    btn('reset', '↺', 'Reset'),
    slider('pp-gravity', 'Gravity', 0, 3, 0.05, round2(clamp(bp.gravity, 0, 3))),
    slider('pp-bounce', 'Bounce', 0, 1, 0.05, subject === 'bounce' ? 0.85 : 0.6),
  ].join('');
  return {
    css: '',
    stage: '<canvas id="pp-canvas" role="img" aria-label="Physics sandbox"></canvas>',
    controls,
    script: PHYSICS_JS,
    cfg: { physics: { subject } },
  };
}

function musicParts(bp: ToyBlueprint): ArchetypeParts {
  const subject = bp.audioSubject ?? 'beat';
  const tab = subject === 'piano' ? 'keys' : subject === 'theremin' ? 'pad' : 'seq';
  const waves: Array<[string, string]> = [['sine', '∿'], ['triangle', '△'], ['sawtooth', '⩘'], ['square', '⊓']];
  const controls = [
    btn('play', '▶', 'Play', 'primary'),
    ...waves.map(([w, ico]) => btn('wave', ico, capitalize(w === 'sawtooth' ? 'saw' : w), '', ` data-wave="${w}"`)),
    slider('mx-bpm', 'BPM', 60, 200, 1, subject === 'drum' ? 100 : 112),
    slider('mx-pitch', 'Pitch', -12, 12, 1, 0),
    btn('random', '🎲', 'Random'),
    btn('clear', '🧹', 'Clear'),
    btn('sound', '🔊', 'Mute'),
  ].join('');
  const stage = `<div class="mx">
  <canvas id="pp-scope" class="mx-scope" role="img" aria-label="Oscilloscope"></canvas>
  <div class="pp-tabs" role="tablist">
    <button class="pp-tab" data-tab="seq">🥁 Sequencer</button><button class="pp-tab" data-tab="keys">🎹 Keys</button><button class="pp-tab" data-tab="pad">🎛️ Pad</button>
  </div>
  <section class="pp-panel" id="mx-seq"><div class="mx-grid" id="mx-grid"></div></section>
  <section class="pp-panel" id="mx-keys"><div class="mx-keys" id="mx-keyrow"></div></section>
  <section class="pp-panel" id="mx-pad"><div class="mx-xy" id="mx-xy"><span class="mx-dot" id="mx-dot"></span><span class="mx-hint">Touch &amp; slide · X = pitch · Y = brightness</span></div></section>
</div>`;
  const css = `
.mx{display:flex;flex-direction:column;height:100%;padding:0 12px 8px;gap:8px}
.mx-scope{flex:none;height:96px;border-radius:16px;background:var(--pp-surface);border:1px solid var(--pp-line)}
.mx-grid{display:grid;grid-template-columns:52px repeat(16,minmax(0,1fr));gap:3px;height:100%;align-content:center}
.mx-lab{font-size:10px;font-weight:800;color:var(--pp-muted);display:flex;align-items:center;text-transform:uppercase;letter-spacing:.04em}
.mx-cell{aspect-ratio:1;min-height:16px;max-height:40px;border-radius:5px;border:1px solid var(--pp-line);background:color-mix(in srgb,var(--pp-surface) 85%,transparent);cursor:pointer;padding:0;transition:background .12s,transform .1s}
.mx-cell.beat4{background:color-mix(in srgb,var(--pp-text) 9%,var(--pp-surface))}
.mx-cell.on{background:var(--pp-primary);border-color:transparent;box-shadow:0 0 10px color-mix(in srgb,var(--pp-primary) 60%,transparent)}
.mx-cell.drum.on{background:var(--pp-secondary)}
.mx-cell.now{outline:2px solid var(--pp-text);outline-offset:-1px}
.mx-keys{display:flex;gap:6px;height:100%;align-items:stretch;padding:4px 0}
.mx-key{flex:1;min-width:0;border-radius:12px;border:1px solid var(--pp-line);background:linear-gradient(180deg,var(--pp-surface),color-mix(in srgb,var(--pp-primary) 12%,var(--pp-surface)));font-weight:800;font-size:13px;display:flex;align-items:flex-end;justify-content:center;padding-bottom:10px;cursor:pointer;transition:transform .08s,background .1s}
.mx-key.down{transform:translateY(3px);background:var(--pp-primary);color:var(--pp-bg)}
.mx-xy{position:relative;height:100%;border-radius:18px;background:radial-gradient(circle at 50% 50%,color-mix(in srgb,var(--pp-secondary) 22%,transparent),transparent 70%),linear-gradient(135deg,var(--pp-surface),color-mix(in srgb,var(--pp-primary) 18%,var(--pp-surface)));border:1px solid var(--pp-line);touch-action:none;overflow:hidden}
.mx-dot{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:var(--pp-primary);box-shadow:0 0 30px var(--pp-primary);opacity:0;transition:opacity .2s;pointer-events:none;left:50%;top:50%}
.mx-xy.active .mx-dot{opacity:1}
.mx-hint{position:absolute;left:0;right:0;bottom:12px;text-align:center;font-size:12px;color:var(--pp-muted);pointer-events:none}`;
  return { css, stage, controls, script: MUSIC_JS, cfg: { music: { subject, tab } } };
}

function artParts(bp: ToyBlueprint): ArchetypeParts {
  const subject = bp.artSubject ?? 'mandala';
  const controls = [
    slider('art-size', 'Size', 1, 40, 1, subject === 'pixel' ? 14 : 6),
    slider('art-sym', 'Symmetry', 1, 16, 1, subject === 'pixel' ? 2 : 8),
    btn('undo', '↶', 'Undo'),
    btn('clear', '🧹', 'Clear'),
    btn('save', '⬇️', 'Save PNG', 'primary'),
  ].join('');
  const stage = `<canvas id="pp-canvas" role="img" aria-label="Drawing canvas"></canvas>
<div class="art-bar">
  <div class="pp-tabs art-tools"><button class="pp-tab" data-tab="mandala">🌸 Mandala</button><button class="pp-tab" data-tab="pixel">👾 Pixel</button><button class="pp-tab" data-tab="fluid">✨ Glow</button></div>
  <div class="art-swatches" id="art-swatches"></div>
</div>
<div class="art-preview" id="art-preview"><img id="art-img" alt="Your artwork"><p>Long-press the image to save it if the download didn't start.</p>${btn('closepreview', '✕', 'Close')}</div>`;
  const css = `
.pp-stage{background:radial-gradient(circle at 50% 50%,color-mix(in srgb,var(--pp-primary) 6%,transparent),transparent 70%),var(--pp-bg)}
.pp-stage.art-grid{background-image:linear-gradient(var(--pp-line) 1px,transparent 1px),linear-gradient(90deg,var(--pp-line) 1px,transparent 1px)}
#pp-canvas{position:absolute;inset:0;cursor:crosshair}
.art-bar{position:absolute;left:8px;right:8px;top:6px;display:flex;flex-direction:column;gap:6px;pointer-events:none}
.art-bar>*{pointer-events:auto}
.art-swatches{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:2px}
.art-sw{flex:none;width:32px;height:32px;border-radius:50%;border:2px solid var(--pp-line);cursor:pointer;padding:0}
.art-sw.active{border-color:var(--pp-text);transform:scale(1.12)}
.art-sw.rainbow{background:conic-gradient(red,orange,yellow,lime,cyan,blue,magenta,red)}
.art-sw.eraser{background:var(--pp-surface);font-size:15px}
.art-preview{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:20px;background:color-mix(in srgb,var(--pp-bg) 88%,transparent);backdrop-filter:blur(6px);z-index:20;text-align:center;font-size:13px;color:var(--pp-muted)}
.art-preview.show{display:flex}
.art-preview img{max-width:100%;max-height:70%;border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.35);-webkit-user-select:auto;user-select:auto}`;
  return { css, stage, controls, script: ART_JS, cfg: { art: { subject } } };
}

function timerParts(bp: ToyBlueprint): ArchetypeParts {
  const subject = bp.timerSubject ?? 'pomodoro';
  const controls = [
    btn('start', '▶', 'Start', 'primary'),
    btn('reset', '↺', 'Reset'),
    btn('skip', '⏭', 'Skip'),
    btn('sound', '🔔', 'Chime'),
  ].join('');
  const stage = `<div class="tm">
  <div class="pp-tabs" role="tablist"><button class="pp-tab" data-tab="focus">⏱ ${subject === 'countdown' ? 'Countdown' : 'Focus'}</button><button class="pp-tab" data-tab="habits">🔥 Habits</button></div>
  <section class="pp-panel" id="tm-focus">
    <div class="tm-ring-wrap" id="tm-ring-wrap">
      <svg class="tm-ring" viewBox="0 0 260 260" aria-hidden="true"><defs><linearGradient id="tm-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--pp-primary)"/><stop offset="1" stop-color="var(--pp-secondary)"/></linearGradient></defs><circle class="tm-track" cx="130" cy="130" r="112"/><circle class="tm-prog" id="tm-prog" cx="130" cy="130" r="112"/></svg>
      <div class="tm-center"><div class="tm-time" id="tm-time">25:00</div><div class="tm-label" id="tm-label">Focus</div></div>
    </div>
    <div class="tm-presets" id="tm-presets"></div>
    <div class="tm-stats" id="tm-stats"></div>
  </section>
  <section class="pp-panel" id="tm-habits">
    <div class="tm-add"><input id="tm-new" placeholder="New habit… (e.g. Stretch 🧘)" maxlength="40" enterkeyhint="done"><button class="pp-btn primary" id="tm-add-btn" type="button">Add</button></div>
    <ul class="tm-list" id="tm-list"></ul>
  </section>
</div>`;
  const css = `
.tm{display:flex;flex-direction:column;height:100%;padding:0 14px 8px;gap:10px;overflow:hidden}
#tm-focus.active{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px}
.tm-ring-wrap{position:relative;width:min(72vw,46vh,300px);aspect-ratio:1}
.tm-ring{width:100%;height:100%;transform:rotate(-90deg)}
.tm-track{fill:none;stroke:var(--pp-line);stroke-width:14}
.tm-prog{fill:none;stroke:url(#tm-grad);stroke-width:14;stroke-linecap:round;stroke-dasharray:703.72;stroke-dashoffset:0;transition:stroke-dashoffset .25s linear;filter:drop-shadow(0 0 8px color-mix(in srgb,var(--pp-primary) 55%,transparent))}
.tm-center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.tm-time{font-size:clamp(38px,13vw,64px);font-weight:800;font-variant-numeric:tabular-nums;letter-spacing:-.02em}
.tm-label{font-size:13px;font-weight:700;color:var(--pp-muted);text-transform:uppercase;letter-spacing:.08em}
.tm-ring-wrap.breathe{animation:tm-breathe 8s ease-in-out infinite}
.tm-ring-wrap.done{animation:tm-pop .6s ease}
@keyframes tm-breathe{0%,100%{transform:scale(.96)}50%{transform:scale(1.03)}}
@keyframes tm-pop{50%{transform:scale(1.08)}}
.tm-presets{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
.tm-stats{font-size:13px;color:var(--pp-muted);font-weight:600;text-align:center}
#tm-habits.active{display:flex;flex-direction:column;gap:10px;overflow:hidden}
.tm-add{display:flex;gap:8px}
.tm-add input{flex:1;min-width:0;min-height:44px;border-radius:14px;border:1px solid var(--pp-line);background:var(--pp-surface);padding:0 14px;-webkit-user-select:text;user-select:text}
.tm-list{list-style:none;display:flex;flex-direction:column;gap:8px;overflow-y:auto;padding-bottom:8px}
.tm-item{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:16px;background:var(--pp-surface);border:1px solid var(--pp-line)}
.tm-emoji{font-size:22px}
.tm-info{flex:1;min-width:0}
.tm-name{font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tm-week{display:flex;gap:4px;margin-top:4px}
.tm-dot{width:10px;height:10px;border-radius:50%;background:var(--pp-line)}
.tm-dot.on{background:var(--pp-primary)}
.tm-streak{font-weight:800;font-size:13px;color:var(--pp-secondary);white-space:nowrap}
.tm-done{min-width:44px;min-height:44px;border-radius:50%;border:2px solid var(--pp-primary);background:transparent;font-size:18px;cursor:pointer}
.tm-done.on{background:var(--pp-primary);color:var(--pp-bg)}
.tm-del{background:none;border:none;color:var(--pp-muted);font-size:16px;min-width:32px;min-height:44px;cursor:pointer}`;
  return {
    css, stage, controls, script: TIMER_JS,
    cfg: { timer: { subject, tab: subject === 'habit' ? 'habits' : 'focus' } },
  };
}

function converterParts(bp: ToyBlueprint): ArchetypeParts {
  const subject = bp.converterSubject ?? 'wheel';
  const controls = [
    btn('go', subject === 'dice' ? '🎲' : subject === 'units' ? '💾' : '🎡', subject === 'dice' ? 'Roll' : subject === 'units' ? 'Save' : 'Spin', 'primary'),
    btn('clearhist', '🧹', 'Clear history'),
    btn('sound', '🔊', 'Sound'),
  ].join('');
  const stage = `<div class="cv">
  <div class="pp-tabs" role="tablist"><button class="pp-tab" data-tab="wheel">🎡 Wheel</button><button class="pp-tab" data-tab="dice">🎲 Dice</button><button class="pp-tab" data-tab="units">🔁 Convert</button></div>
  <section class="pp-panel" id="cv-wheel">
    <div class="cv-wheel-wrap"><canvas id="cv-wheel-canvas" role="img" aria-label="Decision wheel"></canvas><div class="cv-pointer">▼</div></div>
    <div class="cv-result" id="cv-wheel-result">Tap Spin!</div>
    <textarea id="cv-options" rows="2" aria-label="Wheel options (comma separated)">Pizza, Tacos, Sushi, Burgers, Salad, Pasta</textarea>
  </section>
  <section class="pp-panel" id="cv-dice">
    <div class="cv-dtypes" id="cv-dtypes"></div>
    <div class="cv-count"><button class="pp-btn" id="cv-minus" type="button" aria-label="Fewer dice">−</button><span id="cv-n">2</span><button class="pp-btn" id="cv-plus" type="button" aria-label="More dice">+</button></div>
    <div class="cv-dice" id="cv-dice-out"></div>
    <div class="cv-result" id="cv-total">Tap Roll!</div>
  </section>
  <section class="pp-panel" id="cv-units">
    <select id="cv-cat" aria-label="Category"></select>
    <div class="cv-row"><input id="cv-in" type="number" inputmode="decimal" value="1" aria-label="Value"><select id="cv-from" aria-label="From unit"></select></div>
    <button class="pp-btn cv-swap" id="cv-swap" type="button" aria-label="Swap units">⇅</button>
    <div class="cv-row"><output id="cv-out">–</output><select id="cv-to" aria-label="To unit"></select></div>
    <div class="cv-row cv-calc"><input id="cv-expr" placeholder="Quick calc: (12.5 + 3) * 4" aria-label="Quick calculator"><output id="cv-expr-out"></output></div>
  </section>
  <div class="cv-history"><h3>History</h3><ul id="cv-hist"></ul></div>
</div>`;
  const css = `
.cv{display:flex;flex-direction:column;height:100%;padding:0 14px 6px;gap:8px;overflow:hidden}
.cv .pp-panel{display:none;flex-direction:column;align-items:center;gap:10px;flex:none}
.cv .pp-panel.active{display:flex}
.cv-wheel-wrap{position:relative;width:min(70vw,38vh,320px);aspect-ratio:1}
.cv-wheel-wrap canvas{width:100%;height:100%}
.cv-pointer{position:absolute;top:-6px;left:50%;transform:translateX(-50%);font-size:22px;color:var(--pp-text);text-shadow:0 2px 6px rgba(0,0,0,.4)}
.cv-result{font-size:20px;font-weight:800;text-align:center;min-height:28px}
.cv textarea,.cv input,.cv select,.cv output{width:100%;min-height:44px;border-radius:14px;border:1px solid var(--pp-line);background:var(--pp-surface);padding:8px 12px;-webkit-user-select:text;user-select:text}
.cv textarea{resize:none;font-size:13px}
.cv-row{display:flex;gap:8px;width:100%}
.cv-row select{flex:0 0 40%}
.cv output{display:flex;align-items:center;font-weight:800;font-size:18px;overflow:hidden}
.cv-swap{align-self:center}
.cv-dtypes{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}
.cv-dtypes .pp-btn.on{background:var(--pp-primary);color:var(--pp-bg)}
.cv-count{display:flex;align-items:center;gap:14px;font-size:22px;font-weight:800}
.cv-dice{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;min-height:64px}
.cv-die{width:58px;height:58px;border-radius:14px;background:var(--pp-surface);border:2px solid var(--pp-primary);display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:800;box-shadow:0 6px 18px color-mix(in srgb,var(--pp-primary) 25%,transparent)}
.cv-die.rolling{animation:cv-shake .12s linear infinite}
@keyframes cv-shake{0%{transform:rotate(-8deg)}50%{transform:rotate(8deg)}100%{transform:rotate(-8deg)}}
.cv-history{flex:1;min-height:0;overflow-y:auto;border-top:1px solid var(--pp-line);padding-top:6px}
.cv-history h3{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--pp-muted);margin-bottom:4px}
.cv-history ul{list-style:none;display:flex;flex-direction:column;gap:4px;font-size:13px}
.cv-history li{display:flex;justify-content:space-between;gap:8px;padding:6px 10px;border-radius:10px;background:var(--pp-surface)}
.cv-history time{color:var(--pp-muted);font-size:11px;white-space:nowrap}`;
  return { css, stage, controls, script: CONVERTER_JS, cfg: { tool: { subject } } };
}

function studyParts(bp: ToyBlueprint): ArchetypeParts {
  const topic = bp.studyTopic ?? 'General';
  const deck = STUDY_DECKS[topic] ?? STUDY_DECKS.General;
  const controls = [
    btn('again', '✗', 'Practice Again'),
    btn('got', '✓', 'Got It', 'primary'),
    btn('add', '＋', 'Add'),
    btn('shuffle', '🔀', 'Shuffle'),
    btn('resetdeck', '↺', 'Reset'),
  ].join('');
  const stage = `<div class="st">
  <div class="st-top"><div class="st-progress"><div class="st-bar" id="st-bar"></div></div><div class="st-meta" id="st-meta">0 / ${deck.length} mastered</div></div>
  <div class="pp-tabs" role="tablist"><button class="pp-tab" data-tab="cards">🃏 Cards</button><button class="pp-tab" data-tab="quiz">❓ Quiz</button></div>
  <section class="pp-panel" id="st-cards">
    <div class="st-card" id="st-card" role="button" tabindex="0" aria-label="Flip card"><div class="st-inner"><div class="st-face st-front" id="st-front"></div><div class="st-face st-back" id="st-back"></div></div></div>
    <div class="st-timer"><div id="st-timer-bar"></div></div>
    <div class="st-hint" id="st-hint">Tap the card to flip</div>
  </section>
  <section class="pp-panel" id="st-quiz"><div class="st-q" id="st-q"></div><div class="st-opts" id="st-opts"></div><div class="st-hint" id="st-qscore"></div></section>
  <div class="st-modal" id="st-modal" role="dialog" aria-label="Add card"><div class="st-sheet"><h3>New card</h3><input id="st-in-q" placeholder="Front (question)" maxlength="120"><input id="st-in-a" placeholder="Back (answer)" maxlength="120"><div class="st-row">${btn('cancelcard', '✕', 'Cancel')}${btn('savecard', '✓', 'Save card', 'primary')}</div></div></div>
</div>`;
  const css = `
.st{position:relative;display:flex;flex-direction:column;height:100%;padding:0 14px 8px;gap:10px}
.st-top{display:flex;align-items:center;gap:10px}
.st-progress{flex:1;height:10px;border-radius:999px;background:var(--pp-line);overflow:hidden}
.st-bar{height:100%;width:0;border-radius:999px;background:linear-gradient(90deg,var(--pp-primary),var(--pp-secondary));transition:width .4s}
.st-meta{font-size:12px;font-weight:700;color:var(--pp-muted);white-space:nowrap}
#st-cards.active{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px}
.st-card{width:min(100%,420px);flex:1;max-height:340px;min-height:180px;perspective:1000px;cursor:pointer;outline:none}
.st-inner{position:relative;width:100%;height:100%;transition:transform .5s cubic-bezier(.2,.8,.2,1);transform-style:preserve-3d}
.st-card.flipped .st-inner{transform:rotateY(180deg)}
.st-face{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:22px;border-radius:24px;font-size:clamp(22px,6.5vw,34px);font-weight:800;backface-visibility:hidden;-webkit-backface-visibility:hidden;background:var(--pp-surface);border:1px solid var(--pp-line);box-shadow:0 14px 36px rgba(0,0,0,.18);overflow-wrap:anywhere}
.st-back{transform:rotateY(180deg);background:linear-gradient(135deg,color-mix(in srgb,var(--pp-primary) 18%,var(--pp-surface)),var(--pp-surface));color:var(--pp-primary)}
.st-card.got .st-inner{animation:st-ok .4s}
@keyframes st-ok{50%{transform:rotateY(180deg) scale(1.04)}}
.st-timer{width:min(100%,420px);height:4px;border-radius:4px;overflow:hidden}
#st-timer-bar{height:100%;width:0;background:var(--pp-secondary)}
.st-hint{font-size:12px;color:var(--pp-muted);font-weight:600;text-align:center}
#st-quiz.active{display:flex;flex-direction:column;gap:10px;justify-content:center}
.st-q{font-size:clamp(22px,6vw,30px);font-weight:800;text-align:center;padding:18px;border-radius:20px;background:var(--pp-surface);border:1px solid var(--pp-line)}
.st-opts{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.st-opt{min-height:52px;border-radius:14px;border:1px solid var(--pp-line);background:var(--pp-surface);font-weight:700;padding:8px;cursor:pointer}
.st-opt.right{background:#16a34a;color:#fff;border-color:transparent}
.st-opt.wrong{background:#dc2626;color:#fff;border-color:transparent}
.st-modal{position:absolute;inset:0;display:none;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.45);z-index:30}
.st-modal.show{display:flex}
.st-sheet{width:100%;max-width:480px;display:flex;flex-direction:column;gap:10px;padding:18px;border-radius:22px 22px 0 0;background:var(--pp-surface);border:1px solid var(--pp-line)}
.st-sheet input{min-height:46px;border-radius:12px;border:1px solid var(--pp-line);background:var(--pp-bg);padding:0 12px;-webkit-user-select:text;user-select:text}
.st-row{display:flex;gap:8px;justify-content:flex-end}`;
  return { css, stage, controls, script: STUDY_JS, cfg: { study: { topic, deck } } };
}

function puzzleParts(bp: ToyBlueprint): ArchetypeParts {
  const subject = bp.puzzleSubject ?? 'sudoku';
  const controls = [
    btn('newpz', '✨', 'New Game', 'primary'),
    ...(subject === 'sudoku' || subject === '2048' ? [btn('undo', '↩', 'Undo')] : []),
    ...(subject === 'sudoku' ? [btn('notes', '✏️', 'Notes'), btn('hint', '💡', 'Hint'), btn('check', '✓', 'Check')] : []),
    btn('sound', '🔊', 'Sound'),
  ].join('');
  const stage = `<div class="pz" data-subject="${subject}">
  <div class="pz-hud"><span id="pz-left"></span><span id="pz-mid"></span><span id="pz-right"></span></div>
  ${subject === 'sudoku' ? '<div class="pz-subbar" id="pz-subbar"></div>' : ''}
  <div class="pz-board-wrap"><div class="pz-board" id="pz-board" role="grid" aria-label="Puzzle board"></div></div>
  <div class="pz-pad" id="pz-pad"></div>
  <div class="pz-banner" id="pz-banner" hidden><div class="pz-bcard"><h3 id="pz-btitle"></h3><p id="pz-bsub"></p><button class="pp-btn primary" type="button" id="pz-bact">Play Again</button></div></div>
</div>`;
  const css = `
.pz{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:space-between;height:100%;padding:4px 12px 6px;gap:6px}
.pz-hud{width:min(100%,400px);display:flex;align-items:center;justify-content:space-between;font-size:12px;font-weight:800;letter-spacing:.03em;color:var(--pp-muted)}
.pz-subbar{display:flex;gap:6px;justify-content:center;flex:none}
.pz-board-wrap{flex:1;min-height:0;width:100%;display:flex;align-items:center;justify-content:center}
.pz-board{display:grid;background:var(--pp-surface);border:2px solid var(--pp-line);border-radius:14px;overflow:hidden;touch-action:manipulation}
.pz-sudoku{grid-template-columns:repeat(9,1fr);width:min(90vw,46vh,360px);aspect-ratio:1;border-color:color-mix(in srgb,var(--pp-primary) 45%,var(--pp-line))}
.pz-cell{border:1px solid color-mix(in srgb,var(--pp-text) 14%,transparent);background:transparent;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:clamp(14px,4vw,19px);cursor:pointer;padding:0;min-width:0;min-height:0;color:var(--pp-primary);transition:background .1s}
.pz-cell.fixed{color:var(--pp-text)}
.pz-cell.pz-br{border-right:2px solid color-mix(in srgb,var(--pp-text) 48%,transparent)}
.pz-cell.pz-bb{border-bottom:2px solid color-mix(in srgb,var(--pp-text) 48%,transparent)}
.pz-cell.peer{background:color-mix(in srgb,var(--pp-primary) 9%,transparent)}
.pz-cell.same{background:color-mix(in srgb,var(--pp-primary) 22%,transparent)}
.pz-cell.sel{background:color-mix(in srgb,var(--pp-primary) 34%,transparent);outline:2px solid var(--pp-primary);outline-offset:-2px}
.pz-cell.bad{color:#fb7185;background:rgba(244,63,94,.2)}
.pz-notes{display:grid;grid-template-columns:repeat(3,1fr);width:100%;height:100%;font-size:8px;line-height:1;font-weight:700;color:var(--pp-muted);align-items:center;justify-items:center}
.pz-notes i{font-style:normal}
.pz-pad{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;width:min(100%,380px);flex:none}
.pz-numpad{display:grid;grid-template-columns:repeat(5,1fr);gap:5px}
.pz-key{min-height:40px;font-size:16px;padding:0;border-radius:11px}
.pz-key.done{opacity:.34}
.pz-2048{grid-template-columns:repeat(4,1fr);gap:8px;padding:8px;width:min(88vw,46vh,340px);aspect-ratio:1;touch-action:none}
.pz-tile{border-radius:10px;background:color-mix(in srgb,var(--pp-text) 8%,transparent);display:flex;align-items:center;justify-content:center;font-size:clamp(18px,5vw,26px);font-weight:900}
.pz-tile[data-v="2"]{background:color-mix(in srgb,var(--pp-primary) 16%,var(--pp-surface))}
.pz-tile[data-v="4"]{background:color-mix(in srgb,var(--pp-primary) 28%,var(--pp-surface))}
.pz-tile[data-v="8"]{background:color-mix(in srgb,var(--pp-secondary) 35%,var(--pp-surface))}
.pz-tile[data-v="16"],.pz-tile[data-v="32"]{background:var(--pp-secondary);color:var(--pp-bg)}
.pz-tile[data-v="64"],.pz-tile[data-v="128"],.pz-tile[data-v="256"],.pz-tile[data-v="512"],.pz-tile[data-v="1024"],.pz-tile[data-v="2048"]{background:var(--pp-primary);color:var(--pp-bg)}
.pz-dpad{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.pz-dkey{min-height:44px;font-size:18px}
.pz-mines{grid-template-columns:repeat(9,1fr);gap:2px;padding:6px;width:min(90vw,48vh,360px);aspect-ratio:1}
.pz-mcell{border:none;border-radius:6px;background:color-mix(in srgb,var(--pp-primary) 18%,var(--pp-surface));font-weight:800;font-size:14px;cursor:pointer;display:flex;align-items:center;justify-content:center}
.pz-mcell.open{background:color-mix(in srgb,var(--pp-text) 6%,var(--pp-bg))}
.pz-mcell.boom{background:#e11d48;color:#fff}
.pz-memory{grid-template-columns:repeat(4,1fr);gap:8px;padding:8px;width:min(88vw,48vh,340px);aspect-ratio:1}
.pz-card{border-radius:12px;border:1px solid var(--pp-line);background:color-mix(in srgb,var(--pp-primary) 18%,var(--pp-surface));font-size:24px;font-weight:800;cursor:pointer;transition:transform .15s,background .2s}
.pz-card.up{background:var(--pp-surface);border-color:var(--pp-primary)}
.pz-card.hit{background:color-mix(in srgb,var(--pp-primary) 26%,var(--pp-surface))}
.pz-banner{position:absolute;inset:0;background:rgba(4,7,18,.78);display:flex;align-items:center;justify-content:center;z-index:25;padding:16px}
.pz-banner[hidden]{display:none}
.pz-bcard{width:min(100%,300px);padding:20px;border-radius:20px;background:var(--pp-surface);border:2px solid var(--pp-primary);text-align:center;display:flex;flex-direction:column;gap:10px;align-items:center}
.pz-bcard h3{font-size:20px;font-weight:900}
.pz-bcard p{font-size:13px;color:var(--pp-muted);font-weight:600}`;
  return { css, stage, controls, script: PUZZLE_JS, cfg: { puzzle: { subject } } };
}

function partsFor(bp: ToyBlueprint): ArchetypeParts {
  switch (bp.archetype) {
    case 'arcade': return arcadeParts(bp);
    case 'puzzle': return puzzleParts(bp);
    case 'physics': return physicsParts(bp);
    case 'music': return musicParts(bp);
    case 'art': return artParts(bp);
    case 'timer': return timerParts(bp);
    case 'converter': return converterParts(bp);
    case 'study': return studyParts(bp);
  }
}

function escSvg(paths: string): string {
  return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

function renderIconHtml(icon: string): string {
  switch (icon.trim().toLowerCase()) {
    case 'grid':
      return escSvg('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>');
    case 'file-text':
      return escSvg('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>');
    case 'crown':
      return escSvg('<path d="M2 18h20l-2-10-5 4-3-6-3 6-5-4-2 10z"/>');
    case 'wallet':
      return escSvg('<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2"/><path d="M3 5v14a2 2 0 0 0 2 2h15"/>');
    case 'flame':
      return escSvg('<path d="M12 2c1 4 4 6 4 10a4 4 0 1 1-8 0c0-2 1-4 2-6 0 2 1 3 2 3 0-3 0-5 0-7z"/>');
    case 'gamepad':
      return escSvg('<rect x="2" y="6" width="20" height="12" rx="4"/><path d="M6 12h4M8 10v4M15 11h.01M18 13h.01"/>');
    case 'orbit':
      return escSvg('<circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(35 12 12)"/>');
    case 'bot':
      return escSvg('<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01M9 17h6"/>');
    case 'music':
      return escSvg('<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>');
    case 'palette':
      return escSvg('<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1"/><circle cx="13" cy="8" r="1"/><circle cx="15" cy="12" r="1"/>');
    case 'timer':
      return escSvg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 3h6"/>');
    case 'book-open':
      return escSvg('<path d="M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2z"/><path d="M22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z"/>');
    case 'dices':
      return escSvg('<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1"/><circle cx="15.5" cy="15.5" r="1"/><circle cx="12" cy="12" r="1"/>');
    case 'calculator':
      return escSvg('<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 10h2M14 10h2M8 14h2M14 14h2M8 18h2M14 18h2"/>');
    case 'rocket':
      return escSvg('<path d="M12 2c4 3 5 8 4 12l-4 3-4-3c-1-4 0-9 4-12z"/><circle cx="12" cy="9" r="1.5"/>');
    case 'layers':
      return escSvg('<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/>');
    case 'check-square':
      return escSvg('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m8 12 3 3 5-5"/>');
    case 'app-window':
    case 'sparkles':
      return escSvg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/>');
    default:
      if (/^[a-z0-9-]+$/i.test(icon.trim())) {
        return escSvg('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 12h6"/>');
      }
      return escHtml(icon);
  }
}

function shellCss(p: ThemePalette): string {
  const fb = PRESET_PALETTES[0];
  return `:root{--pp-primary:${safeColor(p.primary, fb.primary)};--pp-secondary:${safeColor(p.secondary, fb.secondary)};--pp-bg:${safeColor(p.bg, fb.bg)};--pp-surface:${safeColor(p.surface, fb.surface)};--pp-text:${safeColor(p.text, fb.text)};--pp-mode:${p.mode === 'light' ? 'light' : 'dark'};--pp-muted:color-mix(in srgb,var(--pp-text) 62%,transparent);--pp-line:color-mix(in srgb,var(--pp-text) 14%,transparent);color-scheme:${p.mode === 'light' ? 'light' : 'dark'}}
*{box-sizing:border-box;margin:0;padding:0}
html,body{height:100%;width:100%;background:var(--pp-bg);color:var(--pp-text);font:15px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow:hidden;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;touch-action:manipulation;overscroll-behavior:none}
button,input,select,textarea,output{font:inherit;color:inherit}
#pp-app{position:relative;display:flex;flex-direction:column;height:100%;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);background:radial-gradient(120% 70% at 50% -10%,color-mix(in srgb,var(--pp-primary) 14%,transparent),transparent 60%),var(--pp-bg)}
.pp-header{order:0;display:flex;align-items:center;gap:8px;padding:10px 14px 4px;min-height:44px;flex-wrap:wrap}
.pp-title{display:flex;align-items:center;gap:8px;font-weight:800;font-size:17px;letter-spacing:-.01em;min-width:0}
.pp-icon{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:6px;background:color-mix(in srgb,var(--pp-primary) 16%,transparent);color:var(--pp-primary);font-size:15px;flex:none}
.pp-name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pp-sub{font-size:12px;color:var(--pp-muted);font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pp-creator{margin-left:auto;font-size:11px;font-weight:800;padding:4px 10px;border-radius:999px;background:color-mix(in srgb,var(--pp-secondary) 18%,transparent);color:var(--pp-secondary);border:1px solid color-mix(in srgb,var(--pp-secondary) 40%,transparent);white-space:nowrap}
.pp-modes{order:1;display:flex;gap:6px;overflow-x:auto;padding:4px 14px 8px;scrollbar-width:none;flex:none}
.pp-modes::-webkit-scrollbar{display:none}
.pp-pill{flex:none;min-height:34px;padding:0 14px;border-radius:999px;border:1px solid var(--pp-line);background:var(--pp-surface);font-size:13px;font-weight:700;cursor:pointer;transition:transform .15s,background .2s,color .2s}
.pp-pill.active{background:var(--pp-primary);color:var(--pp-bg);border-color:transparent}
.pp-pill:active{transform:scale(.94)}
.pp-stage{order:2;position:relative;flex:1;min-height:0;overflow:hidden}
.pp-controls{order:3;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;padding:10px 12px 14px;z-index:10;flex:none}
.pp-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:44px;min-height:44px;padding:0 14px;border-radius:14px;border:1px solid var(--pp-line);background:var(--pp-surface);font-weight:700;font-size:14px;cursor:pointer;transition:transform .12s,background .2s,opacity .2s;touch-action:manipulation;white-space:nowrap}
.pp-btn:active{transform:scale(.93)}
.pp-btn.primary{background:var(--pp-primary);color:var(--pp-bg);border-color:transparent}
.pp-btn.on{background:color-mix(in srgb,var(--pp-primary) 22%,var(--pp-surface));border-color:var(--pp-primary)}
.pp-ico{font-size:16px;line-height:1}
.pp-slider{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:var(--pp-muted);padding:0 6px;min-height:44px}
.pp-slider input{width:92px;accent-color:var(--pp-primary);touch-action:none}
.pp-tabs{display:flex;gap:6px;justify-content:center;flex:none}
.pp-tab{min-height:36px;padding:0 14px;border-radius:12px;border:1px solid var(--pp-line);background:transparent;font-weight:700;font-size:13px;cursor:pointer}
.pp-tab.active{background:var(--pp-surface);border-color:var(--pp-primary);color:var(--pp-primary)}
.pp-panel{display:none;flex:1;min-height:0}
.pp-panel.active{display:block}
.layout-bottom .pp-controls{order:3}
.layout-top .pp-controls{order:1;padding:6px 12px 8px}
.layout-top .pp-modes{order:2}
.layout-top .pp-stage{order:3}
.layout-floating-right .pp-controls{position:absolute;right:calc(10px + env(safe-area-inset-right));top:50%;transform:translateY(-50%);flex-direction:column;flex-wrap:nowrap;padding:8px;border-radius:22px;background:color-mix(in srgb,var(--pp-surface) 82%,transparent);border:1px solid var(--pp-line);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);max-height:78%;overflow-y:auto;box-shadow:0 12px 32px rgba(0,0,0,.25)}
.layout-floating-right .pp-btn{padding:0;width:48px}
.layout-floating-right .pp-lbl,.layout-floating-right .pp-slider span{display:none}
.layout-floating-right .pp-slider{padding:4px 0;min-height:0}
.layout-floating-right .pp-slider input{width:44px;height:96px;writing-mode:vertical-lr;direction:rtl}
.layout-floating-right .pp-stage{margin-right:76px}
.layout-minimal .pp-controls{position:absolute;left:50%;bottom:calc(10px + env(safe-area-inset-bottom));transform:translateX(-50%);padding:6px;gap:6px;border-radius:999px;background:color-mix(in srgb,var(--pp-surface) 70%,transparent);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);opacity:.45;transition:opacity .25s;flex-wrap:nowrap;max-width:calc(100% - 20px);overflow-x:auto}
.layout-minimal .pp-controls:hover,.layout-minimal .pp-controls:focus-within,.layout-minimal .pp-controls:active{opacity:1}
.layout-minimal .pp-lbl,.layout-minimal .pp-slider span,.layout-minimal .pp-sub{display:none}
.layout-minimal .pp-btn{border-radius:999px;padding:0;width:44px}
.pp-toast{position:absolute;left:50%;top:calc(12px + env(safe-area-inset-top));transform:translate(-50%,-20px);opacity:0;pointer-events:none;padding:10px 16px;border-radius:999px;background:var(--pp-text);color:var(--pp-bg);font-weight:700;font-size:13px;transition:all .25s;z-index:60;white-space:nowrap}
.pp-toast.show{opacity:1;transform:translate(-50%,0)}
canvas{display:block;width:100%;height:100%;touch-action:none}
.pp-vis-night .pp-stage{filter:brightness(.78) saturate(1.25) hue-rotate(-14deg)}
.pp-vis-calm .pp-stage{filter:saturate(.72) brightness(1.03)}
.pp-vis-neon .pp-stage{filter:saturate(1.6) contrast(1.08)}
.pp-vis-retro .pp-stage{filter:contrast(1.2) sepia(.35)}
.pp-vis-party .pp-stage{animation:pp-hue 6s linear infinite}
@keyframes pp-hue{to{filter:hue-rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.pp-vis-party .pp-stage{animation:none}}`;
}

/**
 * Renders a complete, self-contained toy document from a blueprint and the
 * user's personalization.
 */
export function renderToyHtml(bp: ToyBlueprint, c: ToyCustomization, slug = slugify(c.title)): string {
  const parts = partsFor(bp);
  const palette = c.palette;
  const layout = (['bottom', 'top', 'floating-right', 'minimal'] as const).includes(c.buttonLayout) ? c.buttonLayout : 'bottom';
  const modes = c.customModes.filter((m, i, a) => m.trim() && a.indexOf(m) === i && m !== 'Classic');
  const cfg = {
    title: c.title,
    icon: c.icon,
    slug,
    archetype: bp.archetype,
    palette: {
      primary: safeColor(palette.primary, PRESET_PALETTES[0].primary),
      secondary: safeColor(palette.secondary, PRESET_PALETTES[0].secondary),
      bg: safeColor(palette.bg, PRESET_PALETTES[0].bg),
      surface: safeColor(palette.surface, PRESET_PALETTES[0].surface),
      text: safeColor(palette.text, PRESET_PALETTES[0].text),
      mode: palette.mode,
    },
    buttonLayout: layout,
    creatorName: c.creatorName ?? null,
    customModes: modes,
    speed: bp.speed,
    gravity: bp.gravity,
    ...parts.cfg,
  };
  const pills = modes.length
    ? `<nav class="pp-modes" id="pp-modes" aria-label="Modes">${['Classic', ...modes]
        .map((m, i) => `<button class="pp-pill${i === 0 ? ' active' : ''}" data-mode="${escHtml(m)}" aria-pressed="${i === 0}">${escHtml(m)}</button>`)
        .join('')}</nav>`
    : '<nav class="pp-modes" id="pp-modes" aria-label="Modes" hidden></nav>';
  const creator = c.creatorName ? `<span class="pp-creator" id="pp-creator">Made for ${escHtml(c.creatorName)}</span>` : '';
  const blueprintMeta = encodeURIComponent(JSON.stringify(bp));
  return `<!DOCTYPE html>
<html lang="en" data-mode="${palette.mode === 'light' ? 'light' : 'dark'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<meta name="theme-color" content="${safeColor(palette.bg, '#000000')}">
<meta name="generator" content="PocketPlay OS builtin-smart">
<meta name="pp-blueprint" content="${blueprintMeta}">
<title>${escHtml(c.title)}</title>
<style>
${shellCss(palette)}
${parts.css}
</style>
</head>
<body>
<div id="pp-app" class="layout-${layout} pp-vis-normal" data-archetype="${bp.archetype}">
<header class="pp-header">
<div class="pp-title"><span class="pp-icon" aria-hidden="true">${renderIconHtml(c.icon)}</span><span class="pp-name">${escHtml(c.title)}</span></div>
${c.subtitle ? `<span class="pp-sub">${escHtml(c.subtitle)}</span>` : ''}
${creator}
</header>
${pills}
<main class="pp-stage" id="pp-stage">
${parts.stage}
</main>
<nav class="pp-controls" id="pp-controls" aria-label="Controls">${parts.controls}</nav>
<div class="pp-toast" id="pp-toast" role="status" aria-live="polite"></div>
</div>
<script>var PP_CFG = ${inlineJson(cfg)};</script>
<script>${RUNTIME_JS}</script>
<script>${parts.script}</script>
</body>
</html>
`;
}

// ---------------------------------------------------------------------------
// Verification gate
// ---------------------------------------------------------------------------

const FORBIDDEN: Array<[RegExp, string]> = [
  [/document\s*\.\s*cookie/, 'touches document.cookie'],
  [/indexedDB/, 'uses indexedDB'],
  [/\beval\s*\(/, 'calls eval('],
  [/\bnew\s+Function\s*\(/, 'calls new Function('],
  [/window\s*\.\s*top\b/, 'accesses window.top'],
  [/window\s*\.\s*parent\b/, 'accesses window.parent'],
  [/<script[^>]*\bsrc\s*=\s*["']?\s*(?:https?:)?\/\//i, 'loads an external script'],
];

const EXTERNAL_LINK_TAG_RE = /<link\b[^>]*\bhref\s*=\s*["']?\s*(?:https?:)?\/\/[^>]*>/gi;

/**
 * Static security & runtime-readiness gate for any toy document (builtin or
 * model generated). Shims `localStorage`/`sessionStorage`, strips external
 * stylesheet links cleanly, and parses inline scripts for JS syntax errors.
 */
export function verifyToyHtml(input: string): VerificationReport & { html: string } {
  const hadUpperDoctype = /^\s*<!DOCTYPE\b/.test(input);
  let html = input;
  const errors: string[] = [];
  const warnings: string[] = [];
  const checks: VerificationReport['checks'] = [];
  const repairNotes: string[] = [];

  const check = (name: string, passed: boolean, detail: string, severity: 'error' | 'warning') => {
    checks.push({ name, passed, detail });
    if (!passed) (severity === 'error' ? errors : warnings).push(`${name}: ${detail}`);
  };

  check('document', /<html[\s>]/i.test(html) && /<\/html>/i.test(html), 'complete <html> document', 'error');

  if (!/<meta[^>]+name=["']viewport["']/i.test(html) && /<head[^>]*>/i.test(html)) {
    html = html.replace(/<head([^>]*)>/i, '<head$1>\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">');
    repairNotes.push('Inserted a mobile viewport meta tag.');
  }
  check('viewport', /<meta[^>]+name=["']viewport["']/i.test(html), 'mobile viewport meta tag', 'error');

  // Auto-repair harmless external <link href> tags (e.g., Google Fonts CSS) into a warning.
  const withoutExternalLinks = html.replace(EXTERNAL_LINK_TAG_RE, '');
  if (withoutExternalLinks !== html) {
    html = withoutExternalLinks;
    repairNotes.push('Stripped external <link href> tag(s) for offline sandbox safety.');
    check('external-link', false, 'stripped external <link href> stylesheet/font tag', 'warning');
  }

  for (const [re, label] of FORBIDDEN) {
    const hit = re.test(html);
    check(`sandbox:${label.replace(/\s+/g, '-')}`, !hit, hit ? `document ${label}` : `never ${label.replace(/^uses |^calls |^touches |^accesses |^loads /, '')}`, 'error');
  }

  // Run full verifier: auto-shims localStorage/sessionStorage and parses inline JS syntax.
  const rt = verifyAndRepairToy(html);
  html = rt.html;
  if (hadUpperDoctype) {
    html = html.replace(/^<!doctype html>/i, '<!DOCTYPE html>');
  }
  for (const note of rt.report.repairNotes) {
    if (!repairNotes.includes(note)) repairNotes.push(note);
  }
  for (const w of rt.report.warnings) {
    if (!warnings.includes(w)) warnings.push(w);
  }

  for (const err of rt.report.errors) {
    // Skip duplicate external <script src> notice already reported clearly above.
    if (/External <script src>/i.test(err) && errors.some((e) => /external script/i.test(e))) continue;
    if (!errors.some((e) => e.toLowerCase().includes(err.toLowerCase()))) {
      errors.push(err);
    }
  }
  const syntaxCheck = rt.report.checks.find((c) => c.name === 'JavaScript Syntax Parse');
  if (syntaxCheck) checks.push(syntaxCheck);

  const scripts = html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) ?? [];
  check('inline-script', scripts.length > 0, `${scripts.length} inline script block(s)`, 'error');
  check('bridge', /PocketPlay/.test(html), 'integrates window.PocketPlay', 'warning');
  check('error-reporting', /reportError/.test(html), 'forwards errors to PocketPlay.reportError', 'warning');
  check('touch', /touch-action/.test(html), 'declares touch-action', 'warning');
  const size = byteLength(html);
  check('size', size < 400_000, `${Math.round(size / 1024)} KB`, size < 1_000_000 ? 'warning' : 'error');

  const score = clamp(100 - errors.length * 25 - warnings.length * 4, 0, 100);
  return {
    html,
    passed: errors.length === 0,
    score,
    errors,
    warnings,
    checks,
    autoRepaired: repairNotes.length > 0,
    repairNotes,
  };
}

// ---------------------------------------------------------------------------
// Blueprint embedding
// ---------------------------------------------------------------------------

export function readBlueprint(html: string): ToyBlueprint | undefined {
  const m = /<meta name="pp-blueprint" content="([^"]*)">/.exec(html);
  if (!m) return undefined;
  try {
    const bp = JSON.parse(decodeURIComponent(m[1])) as ToyBlueprint;
    return bp && typeof bp.archetype === 'string' ? bp : undefined;
  } catch {
    return undefined;
  }
}

const GENERIC_TITLES = new Set([
  'document', 'untitled', 'app', 'toy', 'mini app', 'mini-app', 'pocketplay', 'pocketplay os',
  'html', 'index', 'dodge rush', 'custom app', 'new app',
]);

/** Returns true when a version was generated by a remote LLM rather than offline templates. */
export function isAiGeneratedHtml(html: string): boolean {
  return /<meta\b[^>]*name=["']pp-origin["'][^>]*content=["']ai["']/i.test(html);
}

function embedAiOrigin(html: string): string {
  const withoutBlueprint = html.replace(/<meta\s+name=["']pp-blueprint["'][^>]*>\s*/gi, '');
  if (isAiGeneratedHtml(withoutBlueprint)) return withoutBlueprint;
  const meta = '<meta name="pp-origin" content="ai">';
  if (/<head[^>]*>/i.test(withoutBlueprint)) return withoutBlueprint.replace(/<head([^>]*)>/i, `<head$1>\n${meta}`);
  if (/<html[^>]*>/i.test(withoutBlueprint)) return withoutBlueprint.replace(/<html([^>]*)>/i, `<html$1><head>${meta}</head>`);
  return withoutBlueprint;
}

/** Extracts a concise, non-generic `<title>` from model-generated HTML. */
export function extractTitleFromHtml(html: string): string | undefined {
  const m = /<title[^>]*>([^<]{2,60})<\/title>/i.exec(html);
  if (!m) return undefined;
  const decoded = m[1]
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+[—–|-]\s*PocketPlay.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!decoded || decoded.length < 2 || decoded.length > 36) return undefined;
  if (GENERIC_TITLES.has(decoded.toLowerCase())) return undefined;
  return decoded;
}

/**
 * Updates metadata attributes and `--pp-*` CSS variables inside AI-generated HTML
 * when customizing title, palette, or layout without wiping custom AI logic.
 */
export function patchCustomAppHtml(html: string, customization: ToyCustomization): string {
  let out = html;
  const safeTitle = escHtml(customization.title);
  if (/<title[^>]*>[\s\S]*?<\/title>/i.test(out)) {
    out = out.replace(/<title[^>]*>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
  }
  const p = customization.palette;
  if (/<html\b/i.test(out)) {
    if (/data-theme-mode=["'][^"']*["']/i.test(out)) {
      out = out.replace(/data-theme-mode=["'][^"']*["']/i, `data-theme-mode="${escHtml(p.mode)}"`);
    }
    if (/data-button-layout=["'][^"']*["']/i.test(out)) {
      out = out.replace(/data-button-layout=["'][^"']*["']/i, `data-button-layout="${escHtml(customization.buttonLayout)}"`);
    }
  }
  const vars: Array<[string, string]> = [
    ['--pp-primary', safeColor(p.primary, '#ff6d5a')],
    ['--pp-secondary', safeColor(p.secondary, '#818cf8')],
    ['--pp-bg', safeColor(p.bg, '#141519')],
    ['--pp-surface', safeColor(p.surface, '#1e2027')],
    ['--pp-text', safeColor(p.text, '#f3f4f6')],
  ];
  for (const [varName, val] of vars) {
    const varRe = new RegExp(`(${varName}\\s*:\\s*)([^;}\\n]+)`, 'gi');
    out = out.replace(varRe, `$1${val}`);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Synthesis pipeline
// ---------------------------------------------------------------------------

type Emit = (stage: BuildProgressEvent['stage'], label: string, progress: number, extra?: Partial<BuildProgressEvent>) => Promise<void>;

function makeEmitter(onProgress?: (e: BuildProgressEvent) => void): Emit {
  return async (stage, label, progress, extra) => {
    try {
      onProgress?.({ stage, label, progress, ...extra });
    } catch {
      /* a faulty listener must never break the build */
    }
    await tick();
  };
}

function abortError(): Error {
  const err = new Error('The operation was aborted');
  err.name = 'AbortError';
  return err;
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw abortError();
}

interface GeneratedHtml {
  html: string;
  report: VerificationReport;
  notes: string[];
  usedProvider: boolean;
}

async function generateHtml(
  bp: ToyBlueprint,
  customization: ToyCustomization,
  slug: string,
  skills: SkillId[],
  capabilities: ToyCapabilities,
  prompt: string,
  provider: ProviderConfig | undefined,
  emit: Emit,
  existingHtml?: string,
  signal?: AbortSignal,
  allowOfflineFallback = false,
): Promise<GeneratedHtml> {
  const notes: string[] = [];
  if (isRemoteProvider(provider)) {
    const effectiveProvider = resolveEffectiveProviderConfig(provider);
    const providerLabel = PROVIDER_DISPLAY_NAMES[effectiveProvider.mode];
    await emit('synthesize', `Asking ${providerLabel} to write the toy`, 0.45, { detail: effectiveProvider.model, skills });
    try {
      const res = await generateWithProvider(effectiveProvider, {
        prompt,
        skills,
        customization,
        capabilities,
        existingHtml,
        signal,
      });
      throwIfAborted(signal);
      await emit('lint', 'Linting model output', 0.68);
      let report = verifyToyHtml(embedAiOrigin(res.html));
      let finalNotes = res.notes;

      // Skip instant self-repair on Pollinations (45s IP rate limit would trigger HTTP 402);
      // keep 1 targeted self-repair retry for all other remote providers.
      if (!report.passed) {
        throwIfAborted(signal);
        const firstErrors = [...report.errors];
        if (effectiveProvider.mode === 'pollinations') {
          throw new Error(`model output failed verification (${firstErrors.join('; ')})`);
        }
        await emit('synthesize', `Auto-repairing output with ${providerLabel}...`, 0.74, {
          detail: firstErrors.join('; '),
          skills,
        });
        try {
          const repairedRes = await generateWithProvider(effectiveProvider, {
            prompt,
            skills,
            customization,
            capabilities,
            existingHtml,
            repairFeedback: { previousHtml: res.html, errors: firstErrors },
            signal,
          });
          throwIfAborted(signal);
          await emit('lint', 'Re-verifying repaired output', 0.79);
          report = verifyToyHtml(embedAiOrigin(repairedRes.html));
          if (!report.passed) {
            throw new Error(`model output failed verification (${report.errors.join('; ')})`);
          }
          finalNotes = `${repairedRes.notes} (Passed after 1 self-repair retry.)`;
        } catch (repairErr) {
          throwIfAborted(signal);
          const repairMsg = repairErr instanceof Error ? repairErr.message : String(repairErr);
          if (/failed verification/.test(repairMsg)) throw repairErr;
          throw new Error(`model output failed verification (${firstErrors.join('; ')}; retry failed: ${repairMsg})`);
        }
      }

      notes.push(finalNotes, ...report.repairNotes);
      const { html, ...rest } = report;
      return { html, report: rest, notes, usedProvider: true };
    } catch (err) {
      throwIfAborted(signal);
      // Never silently replace a failed remote AI request with a random offline template unless explicitly requested.
      if (!allowOfflineFallback) throw err;
      const msg = err instanceof Error ? err.message : String(err);
      notes.push(`Built offline (Smart Synthesizer fallback: ${msg}). Provider ${effectiveProvider.mode} unavailable, used builtin-smart instead.`);
      await emit('synthesize', 'Provider unavailable — switching to the built-in engine', 0.5, { detail: msg, skills });
    }
  } else {
    await emit('synthesize', 'Synthesizing playable HTML offline', 0.45, { skills });
  }
  const raw = renderToyHtml(bp, customization, slug);
  await emit('lint', 'Linting for sandbox safety', 0.7);
  const { html, ...report } = verifyToyHtml(raw);
  return { html, report, notes, usedProvider: false };
}

/**
 * Turns a plain-English idea into a playable, versioned PocketPlay mini-app.
 * Uses the configured remote AI backend cleanly (throwing on error unless
 * `allowOfflineFallback` is explicitly true), or renders offline templates for
 * `builtin-smart`.
 */
export async function synthesizeToy(request: SynthesizeRequest): Promise<ToyApp> {
  const emit = makeEmitter(request.onProgress);
  const prompt = (request.prompt ?? '').trim() || 'a fun arcade game';
  try {
    await emit('intake', 'Reading your idea', 0.05, { detail: prompt.slice(0, 120) });
    const route = routeSkills(prompt, request.categoryHint);
    await emit('skills', `Loaded ${route.skills.length} curated skills`, 0.15, { skills: route.skills });
    const bp = blueprintFromTraits(route.traits);
    const customization = buildCustomization(prompt, route.traits, route.traits.matchedKnownArchetype, request.customization);
    await emit('blueprint', `Blueprint: ${route.traits.matchedKnownArchetype ? describeBlueprint(bp) : customization.title}`, 0.3, {
      detail: `${customization.title} · ${customization.palette.name} · controls ${customization.buttonLayout}`,
      skills: route.skills,
    });

    const id = makeId();
    const initialSlug = `${slugify(customization.title)}-${id.slice(-4)}`;
    const capabilities = capabilitiesFor(route.skills);
    throwIfAborted(request.signal);
    const gen = await generateHtml(
      bp, customization, initialSlug, route.skills, capabilities, prompt, request.provider, emit, undefined, request.signal, request.allowOfflineFallback === true,
    );
    throwIfAborted(request.signal);

    // If a remote AI model produced a clean <title> and the prompt wasn't explicitly named, refine title.
    if (gen.usedProvider && !request.customization?.title && !route.traits.explicitTitle) {
      const htmlTitle = extractTitleFromHtml(gen.html);
      const wordCount = prompt.split(/\s+/).filter(Boolean).length;
      if (htmlTitle && (customization.title === 'Custom App' || (!route.traits.matchedKnownArchetype && wordCount > 7))) {
        customization.title = htmlTitle;
      }
      if (!route.traits.matchedKnownArchetype) {
        customization.subtitle = 'Custom AI App';
      }
    }
    const slug = `${slugify(customization.title)}-${id.slice(-4)}`;

    await emit('verify', gen.report.passed ? `Verified · score ${gen.report.score}` : 'Verification warnings', 0.84, {
      detail: [...gen.report.errors, ...gen.report.warnings].join('; ') || undefined,
    });
    await emit('package', 'Packaging version 1', 0.94);

    const now = Date.now();
    const initialLabel = gen.usedProvider
      ? `${customization.title}`
      : capitalize(describeBlueprint(bp));
    const version: ToyVersion = {
      version: 1,
      timestamp: now,
      prompt,
      changelog: [`Initial build: ${initialLabel}.`, ...gen.notes].join(' '),
      skillsUsed: route.skills,
      html: gen.html,
      sizeBytes: byteLength(gen.html),
      verificationScore: gen.report.score,
    };
    const app: ToyApp = {
      id,
      slug,
      category: route.category,
      description: prompt.slice(0, 280),
      createdAt: now,
      updatedAt: now,
      currentVersion: 1,
      customization,
      capabilities,
      versions: [version],
    };
    throwIfAborted(request.signal);
    await emit('complete', `${customization.title} is ready`, 1, { skills: route.skills });
    return app;
  } catch (err) {
    if (request.signal?.aborted) throw err;
    await emit('error', 'Build failed', 1, { detail: err instanceof Error ? err.message : String(err) });
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Evolution
// ---------------------------------------------------------------------------

const EMOJI_RE = /\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic})*/u;

interface EvolutionPlan {
  blueprint: ToyBlueprint;
  customization: ToyCustomization;
  changes: string[];
}

/**
 * Parses an evolution prompt into concrete blueprint + customization patches.
 */
export function planEvolution(app: ToyApp, evolutionPrompt: string, current: ToyBlueprint): EvolutionPlan {
  const prompt = evolutionPrompt.trim();
  const traits = extractTraits(prompt, app.category);
  const lower = prompt.toLowerCase();
  const bp: ToyBlueprint = { ...current, mechanics: [...current.mechanics] };
  const c: ToyCustomization = {
    ...app.customization,
    palette: { ...app.customization.palette },
    customModes: [...app.customization.customModes],
  };
  const changes: string[] = [];

  // Title first, then scrub it so its words don't trigger other traits.
  let scrubbed = lower;
  if (traits.explicitTitle && traits.explicitTitle !== c.title) {
    changes.push(`Renamed "${c.title}" → "${traits.explicitTitle}"`);
    c.title = traits.explicitTitle;
    scrubbed = scrubbed.split(traits.explicitTitle.toLowerCase()).join(' ');
  }

  const emoji = EMOJI_RE.exec(prompt)?.[0];
  if (emoji && emoji !== c.icon) {
    c.icon = emoji;
    changes.push(`New icon ${emoji}`);
  }

  if (traits.paletteHint || traits.themeModeHint) {
    const next = resolvePalette(traits.paletteHint, traits.themeModeHint, c.palette);
    if (next.id !== c.palette.id || next.mode !== c.palette.mode || next.primary !== c.palette.primary) {
      c.palette = next;
      c.badgeColor = next.primary;
      changes.push(`Theme → ${next.name} (${next.mode})`);
    }
  }

  if (traits.buttonLayoutHint && traits.buttonLayoutHint !== c.buttonLayout) {
    c.buttonLayout = traits.buttonLayoutHint;
    changes.push(`Controls moved to ${traits.buttonLayoutHint}`);
  }

  if (/\b(?:remove|hide|drop)\b[^.,;]*\b(?:creator|badge|name tag)\b/.test(lower) && c.creatorName) {
    changes.push(`Removed "Made for ${c.creatorName}" badge`);
    c.creatorName = undefined;
  } else if (traits.creatorName && traits.creatorName !== c.creatorName) {
    c.creatorName = traits.creatorName;
    changes.push(`Made for ${traits.creatorName}`);
  }

  for (const m of traits.removedModes) {
    const idx = c.customModes.findIndex((x) => x.toLowerCase() === m.toLowerCase());
    if (idx >= 0) {
      c.customModes.splice(idx, 1);
      changes.push(`Removed ${m} mode`);
    }
  }
  for (const m of traits.customModes) {
    if (!c.customModes.some((x) => x.toLowerCase() === m.toLowerCase())) {
      c.customModes.push(m);
      changes.push(`Added ${m} mode`);
    }
  }

  if (traits.gravityMultiplier !== 1) {
    const next = round2(clamp(bp.gravity * traits.gravityMultiplier, 0.1, 3));
    if (next !== bp.gravity) {
      changes.push(`Gravity ×${bp.gravity} → ×${next}`);
      bp.gravity = next;
    }
  }
  if (traits.speedMultiplier !== 1) {
    const next = round2(clamp(bp.speed * traits.speedMultiplier, 0.25, 4));
    if (next !== bp.speed) {
      changes.push(`Speed ×${bp.speed} → ×${next}`);
      bp.speed = next;
    }
  }

  if (bp.archetype === 'arcade') {
    if (traits.powerups && !bp.powerups) {
      bp.powerups = true;
      changes.push('Added power-ups (shield, 2× score, slow-mo)');
    }
    for (const m of detectMechanics(scrubbed)) {
      if (!bp.mechanics.includes(m) && !/\b(?:remove|no more|without)\b/.test(scrubbed)) {
        bp.mechanics.push(m);
        changes.push(`Mashed in ${MECHANIC_LABEL[m]}`);
      }
    }
  } else if (bp.archetype === 'puzzle') {
    const s = detectPuzzleSubject(scrubbed);
    if (s && s !== bp.puzzleSubject) { bp.puzzleSubject = s; changes.push(`Puzzle → ${s}`); }
  } else if (bp.archetype === 'physics') {
    const s = detectPhysicsSubject(scrubbed);
    if (s && s !== bp.physicsSubject) { bp.physicsSubject = s; changes.push(`Simulation → ${s}`); }
  } else if (bp.archetype === 'music') {
    const s = detectAudioSubject(scrubbed);
    if (s && s !== bp.audioSubject) { bp.audioSubject = s; changes.push(`Instrument → ${s}`); }
  } else if (bp.archetype === 'art') {
    const s = detectArtSubject(scrubbed);
    if (s && s !== bp.artSubject) { bp.artSubject = s; changes.push(`Brush → ${s}`); }
  } else if (bp.archetype === 'timer') {
    const s = detectTimerSubject(scrubbed);
    if (s && s !== bp.timerSubject) { bp.timerSubject = s; changes.push(`Timer → ${s}`); }
  } else if (bp.archetype === 'converter') {
    const s = detectConverterSubject(scrubbed);
    if (s && s !== bp.converterSubject) { bp.converterSubject = s; changes.push(`Tool → ${s}`); }
  } else if (bp.archetype === 'study') {
    const s = detectStudyTopic(scrubbed);
    if (s && s !== bp.studyTopic) { bp.studyTopic = s; changes.push(`Deck → ${s}`); }
  }

  const subtitleWasAuto = !app.customization.subtitle || app.customization.subtitle === capitalize(describeBlueprint(current));
  if (subtitleWasAuto) c.subtitle = capitalize(describeBlueprint(bp));

  return { blueprint: bp, customization: c, changes };
}

/**
 * Applies a plain-English change request to a toy, producing a new immutable
 * version while keeping every prior version intact.
 */
export async function evolveToy(app: ToyApp, evolutionPrompt: string, options: EvolveOptions = {}): Promise<ToyApp> {
  const emit = makeEmitter(options.onProgress);
  const prompt = evolutionPrompt.trim();
  try {
    await emit('intake', 'Reading your change request', 0.05, { detail: prompt.slice(0, 120) });
    const latest = app.versions.find((v) => v.version === app.currentVersion) ?? app.versions[app.versions.length - 1];
    const aiBuilt = latest ? isAiGeneratedHtml(latest.html) : false;
    if (aiBuilt && !isRemoteProvider(options.provider)) {
      throw new Error(
        'This custom app was built with live AI. Switch to an AI engine (Pollinations, Puter, or BYOK) to evolve its code, or use Customize to update its name, icon, and palette.',
      );
    }
    const current = (latest && readBlueprint(latest.html)) ?? blueprintFromTraits(routeSkills(app.description, app.category).traits);
    const plan = planEvolution(app, prompt, current);
    const skills = skillsForBlueprint(plan.blueprint, latest?.skillsUsed ?? []);
    await emit('skills', `Loaded ${skills.length} curated skills`, 0.15, { skills });
    await emit('blueprint', plan.changes.length ? `Planned ${plan.changes.length} change(s)` : 'Refining the current build', 0.3, {
      detail: plan.changes.join(' · ') || prompt,
      skills,
    });

    const capabilities = capabilitiesFor(skills);
    const providerPrompt = `${app.description}\n\nChange request: ${prompt}`;
    throwIfAborted(options.signal);
    const gen = await generateHtml(
      plan.blueprint, plan.customization, app.slug, skills, capabilities, providerPrompt, options.provider, emit,
      latest?.html, options.signal, options.allowOfflineFallback === true,
    );
    throwIfAborted(options.signal);

    await emit('verify', gen.report.passed ? `Verified · score ${gen.report.score}` : 'Verification warnings', 0.84, {
      detail: [...gen.report.errors, ...gen.report.warnings].join('; ') || undefined,
    });
    const nextVersion = Math.max(app.currentVersion, ...app.versions.map((v) => v.version)) + 1;
    await emit('package', `Packaging version ${nextVersion}`, 0.94);

    const now = Math.max(Date.now(), app.updatedAt + 1, (latest?.timestamp ?? 0) + 1);
    const changelog = [
      plan.changes.length ? `${plan.changes.join('; ')}.` : `Refined build: ${prompt}`,
      ...gen.notes,
    ].join(' ');
    const version: ToyVersion = {
      version: nextVersion,
      timestamp: now,
      prompt,
      changelog,
      skillsUsed: skills,
      html: gen.html,
      sizeBytes: byteLength(gen.html),
      verificationScore: gen.report.score,
    };
    const next: ToyApp = {
      ...app,
      category: app.category === 'ai-sim' ? 'ai-sim' : archetypeToCategory(plan.blueprint.archetype),
      updatedAt: now,
      currentVersion: nextVersion,
      customization: plan.customization,
      capabilities,
      versions: [...app.versions, version],
    };
    throwIfAborted(options.signal);
    await emit('complete', `${plan.customization.title} v${nextVersion} is ready`, 1, { skills });
    return next;
  } catch (err) {
    if (options.signal?.aborted) throw err;
    await emit('error', 'Evolution failed', 1, { detail: err instanceof Error ? err.message : String(err) });
    throw err;
  }
}
