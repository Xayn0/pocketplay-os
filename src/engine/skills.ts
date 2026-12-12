import type { ButtonLayout, SkillDefinition, SkillId, ToyCategory } from '../types/os';

/**
 * Concrete interaction archetype the offline synthesizer knows how to build.
 */
export type ToyArchetype = 'arcade' | 'puzzle' | 'physics' | 'music' | 'art' | 'timer' | 'converter' | 'study';

/**
 * Arcade mechanics that can be combined into mashups. The first detected
 * "primary" mechanic drives the core loop; the rest layer on top of it.
 */
export type ArcadeMechanic =
  | 'flappy'
  | 'slingshot'
  | 'dodger'
  | 'brick-breaker'
  | 'snake'
  | 'shooter'
  | 'gravity-flip'
  | 'obstacles';

export type PuzzleSubject = 'sudoku' | '2048' | 'minesweeper' | 'memory';
export type PhysicsSubject = 'gravity' | 'orbit' | 'pendulum' | 'walker' | 'bounce' | 'spring';
export type AudioSubject = 'drum' | 'piano' | 'theremin' | 'beat';
export type ArtSubject = 'mandala' | 'pixel' | 'fluid';
export type TimerSubject = 'pomodoro' | 'habit' | 'countdown';
export type ConverterSubject = 'wheel' | 'dice' | 'units';

/**
 * Everything the router can infer from a plain-English prompt.
 */
export interface ExtractedTraits {
  archetype: ToyArchetype;
  matchedKnownArchetype: boolean;
  mechanics: ArcadeMechanic[];
  isMashup: boolean;
  gravityMultiplier: number;
  speedMultiplier: number;
  /** Preset palette id from `PRESET_PALETTES`. */
  paletteHint?: string;
  themeModeHint?: 'dark' | 'light';
  buttonLayoutHint?: ButtonLayout;
  creatorName?: string;
  customModes: string[];
  removedModes: string[];
  suggestedTitle: string;
  suggestedIcon: string;
  /** Explicit title requested by the user ("called X", "rename to X"). */
  explicitTitle?: string;
  puzzleSubject?: PuzzleSubject;
  physicsSubject?: PhysicsSubject;
  audioSubject?: AudioSubject;
  artSubject?: ArtSubject;
  timerSubject?: TimerSubject;
  converterSubject?: ConverterSubject;
  studyTopic?: string;
  powerups: boolean;
  wantsSfx: boolean;
  wantsHaptics: boolean;
}

export interface RouteResult {
  skills: SkillId[];
  category: ToyCategory;
  traits: ExtractedTraits;
}

/**
 * Curated skill registry. Each skill's guidelines are injected verbatim into
 * BYOK model prompts and mirrored by the offline template builders.
 */
export const SKILL_REGISTRY: Record<SkillId, SkillDefinition> = {
  'mobile-os-ux': {
    id: 'mobile-os-ux',
    name: 'Mobile OS UX',
    tagline: 'Thumb-first, safe-area aware, 60fps mobile ergonomics.',
    category: 'core',
    keywords: ['app', 'phone', 'mobile', 'tap', 'swipe', 'touch', 'button', 'layout'],
    guidelines: [
      'Ship one self-contained HTML document with inline <style> and <script>; no external URLs or CDNs.',
      'Include <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no"> and respect env(safe-area-inset-*).',
      'All touch targets are at least 44x44 CSS px; use touch-action: manipulation on chrome and touch-action: none on canvases.',
      'Support touch, mouse (pointer events) and keyboard input simultaneously.',
      'Scale canvases by devicePixelRatio and re-fit them on resize for crisp HiDPI rendering.',
      'Report runtime errors via window.PocketPlay.reportError and never let an exception freeze the toy.',
    ],
    defaultCapabilities: { haptics: true },
  },
  'personal-customizer': {
    id: 'personal-customizer',
    name: 'Personal Customizer',
    tagline: 'Theme palette, control layout, creator badge and custom modes.',
    category: 'core',
    keywords: ['theme', 'color', 'colour', 'mode', 'dark', 'light', 'layout', 'for', 'by', 'name', 'rename'],
    guidelines: [
      'Expose the palette as CSS variables --pp-primary, --pp-secondary, --pp-bg, --pp-surface, --pp-text and read them for canvas drawing.',
      'Render the control bar inside a container whose class is layout-bottom, layout-top, layout-floating-right or layout-minimal and style each placement.',
      'When a creator name is set, show a visible "Made for <name>" badge in the header.',
      'Render every custom mode as a tappable pill that live-changes speed, gravity, difficulty or visuals.',
    ],
    defaultCapabilities: {},
  },
  'arcade-2d': {
    id: 'arcade-2d',
    name: 'Arcade 2D',
    tagline: '60fps canvas games, mashup mechanics, juice and high scores.',
    category: 'game',
    keywords: [
      'game', 'arcade', 'flappy', 'bird', 'snake', 'brick', 'breakout', 'shooter', 'shoot', 'dodge', 'dodger',
      'slingshot', 'angry birds', 'runner', 'jump', 'score', 'level', 'enemy', 'enemies', 'asteroid', 'invaders',
      'platformer', 'pong', 'blast',
    ],
    guidelines: [
      'Drive the game with requestAnimationFrame and a clamped delta-time step so speed is frame-rate independent.',
      'Add particle bursts, screen shake and WebAudio-synthesized SFX for juicy feedback; never load audio files.',
      'Show score, combo multiplier, lives and best score in a HUD; offer pause and restart controls.',
      'Persist the high score with window.PocketPlay.storage (fallback to an in-memory Map).',
      'Mashups combine mechanics in one loop (e.g. flap + slingshot targets, dodger + gravity flip, bricks + lasers, snake + obstacles).',
    ],
    defaultCapabilities: { canvas: true, audio: true, haptics: true, storage: true },
  },
  'physics-sandbox': {
    id: 'physics-sandbox',
    name: 'Physics & Robotics Sandbox',
    tagline: 'Verlet bodies, springs, gravity wells, pendulums and walkers.',
    category: 'physics',
    keywords: [
      'physics', 'gravity', 'orbit', 'planet', 'pendulum', 'robot', 'robotics', 'walker', 'spring', 'bounce',
      'bouncy', 'balls', 'simulation', 'simulator', 'sandbox', 'collision', 'ragdoll', 'newton', 'solar system',
    ],
    guidelines: [
      'Use a fixed-step Verlet integrator with distance constraints for stable chains, springs and soft bodies.',
      'Tap to spawn bodies, drag to grab and fling them; provide live gravity and bounciness sliders.',
      'Render motion trails, and offer pause, clear and reset controls.',
    ],
    defaultCapabilities: { canvas: true, haptics: true },
  },
  'audio-synth': {
    id: 'audio-synth',
    name: 'Audio Synth',
    tagline: 'WebAudio oscillators, drum synthesis, sequencers and scopes.',
    category: 'music',
    keywords: [
      'music', 'sound', 'synth', 'beat', 'drum', 'drums', 'piano', 'keyboard', 'theremin', 'melody', 'sequencer',
      'bpm', 'loop', 'dj', 'instrument', 'chord', 'song', 'sfx', 'audio',
    ],
    guidelines: [
      'Create the AudioContext lazily on the first user gesture and resume it if suspended.',
      'Synthesize every sound with oscillators, noise buffers and gain envelopes; no samples or network audio.',
      'Offer waveform selection (sine, triangle, sawtooth, square), BPM/pitch control and a mute toggle.',
      'Draw a live oscilloscope from an AnalyserNode on a canvas.',
    ],
    defaultCapabilities: { audio: true, canvas: true },
  },
  'canvas-art': {
    id: 'canvas-art',
    name: 'Canvas Art',
    tagline: 'Symmetry brushes, pixel grids, glow trails and PNG export.',
    category: 'art',
    keywords: [
      'draw', 'drawing', 'paint', 'painter', 'art', 'mandala', 'pixel', 'sketch', 'doodle', 'brush', 'canvas',
      'fluid', 'glow', 'symmetry', 'kaleidoscope', 'graffiti', 'coloring',
    ],
    guidelines: [
      'Paint with pointer events on a DPR-scaled canvas using touch-action: none.',
      'Provide color swatches, a brush size slider, a symmetry multiplier, undo stack and clear.',
      'Export artwork with canvas.toDataURL("image/png") through a download link.',
    ],
    defaultCapabilities: { canvas: true, haptics: true },
  },
  'utility-studio': {
    id: 'utility-studio',
    name: 'Utility Studio',
    tagline: 'Timers, habits, converters, dice, wheels and flashcards.',
    category: 'utility',
    keywords: [
      'timer', 'pomodoro', 'focus', 'habit', 'streak', 'countdown', 'converter', 'convert', 'calculator',
      'unit', 'dice', 'wheel', 'decision', 'flashcard', 'flashcards', 'quiz', 'study', 'learn', 'vocab', 'tool',
    ],
    guidelines: [
      'Keep utilities instant and glanceable: one primary action, big numerals, clear state.',
      'Animate state changes (SVG progress rings, card flips, spinning wheels) with CSS transitions or rAF.',
      'Never use eval or new Function; parse formulas with a small hand-written parser.',
    ],
    defaultCapabilities: { storage: true, haptics: true },
  },
  'offline-vault': {
    id: 'offline-vault',
    name: 'Offline Vault',
    tagline: 'Durable per-toy persistence through the PocketPlay bridge.',
    category: 'core',
    keywords: ['save', 'saved', 'history', 'streak', 'high score', 'highscore', 'persist', 'remember', 'deck', 'progress'],
    guidelines: [
      'Persist state only through window.PocketPlay.storage.get/set/remove/keys (all Promise based).',
      'Fall back to an in-memory Map when window.PocketPlay is absent; never touch localStorage, sessionStorage or cookies.',
      'Load persisted state asynchronously and render a sensible default immediately.',
    ],
    defaultCapabilities: { storage: true },
  },
};

// ---------------------------------------------------------------------------
// Keyword tables
// ---------------------------------------------------------------------------

type Weighted = [RegExp, number];

const ARCHETYPE_SIGNALS: Record<ToyArchetype, Weighted[]> = {
  arcade: [
    [/\bgames?\b/, 3], [/\barcade\b/, 4], [/\bplay(?:able|er)?\b/, 1], [/\bscore\b/, 2], [/\blevels?\b/, 1],
    [/\benem(?:y|ies)\b/, 3], [/\bboss\b/, 2], [/\brunner\b/, 3], [/\bjump(?:ing)?\b/, 2], [/\bplatformer\b/, 4],
    [/\bpong\b/, 4], [/\bspace ?ship\b/, 3], [/\bpower-?ups?\b/, 3], [/\blives\b/, 2], [/\bcoins?\b/, 2],
  ],
  puzzle: [
    [/\bs[ou]dok[ou]\b/, 10], [/\b9\s*x\s*9\b/, 6], [/\b2048\b/, 10], [/\bmines? ?sweeper\b/, 10],
    [/\bmemory\s*(?:game|match|cards?)\b|\bmatching\s*(?:cards?|pairs?)\b/, 9],
    [/\bpuzzles?\b/, 6], [/\bboard ?games?\b|\bnumber ?puzzle\b|\blogic ?puzzle\b/, 5], [/\bminefield\b/, 5],
  ],
  physics: [
    [/\bphysics\b/, 4], [/\bgravity\b/, 2], [/\borbit(?:s|al|ing)?\b/, 4], [/\bplanets?\b/, 3], [/\bpendul(?:um|ums|a)\b/, 5],
    [/\brobot(?:s|ic|ics)?\b/, 4], [/\bwalk(?:er|ers|ing)\b/, 3], [/\bsprings?\b/, 3], [/\bbounc(?:e|y|ing)\b/, 2],
    [/\bsimulat(?:ion|or|e)\b/, 3], [/\bsandbox\b/, 3], [/\bcollisions?\b/, 2], [/\bragdoll\b/, 4], [/\bnewton/, 3],
    [/\bsolar system\b/, 5], [/\bblack holes?\b/, 4], [/\bballs\b/, 1],
  ],
  music: [
    [/\bmusic(?:al)?\b/, 4], [/\bbeats?\b/, 3], [/\bdrums?\b/, 4], [/\bpiano\b/, 5], [/\bsynth(?:esizer)?\b/, 4],
    [/\bsequencer\b/, 5], [/\btheremin\b/, 5], [/\bmelod(?:y|ies)\b/, 4], [/\bbpm\b/, 3], [/\bdj\b/, 4],
    [/\binstrument\b/, 4], [/\bchords?\b/, 3], [/\bsongs?\b/, 2], [/\bloops?\b/, 1], [/\bxylophone\b/, 5],
    [/\bsound ?board\b/, 5], [/\b(?:musical|midi|synth) notes?\b/, 3],
  ],
  art: [
    [/\bdraw(?:ing)?\b/, 4], [/\bpaint(?:er|ing)?\b/, 4], [/\bart\b/, 3], [/\bmandala\b/, 5], [/\bpixel\b/, 3],
    [/\bsketch\b/, 4], [/\bdoodle\b/, 4], [/\bbrush(?:es)?\b/, 4], [/\bfluid\b/, 3], [/\bglow(?:ing)?\b/, 1],
    [/\bsymmetr(?:y|ic)\b/, 4], [/\bkaleidoscope\b/, 5], [/\bgraffiti\b/, 4], [/\bcoloring\b/, 3], [/\bspirograph\b/, 4],
  ],
  timer: [
    [/\btimer\b/, 5], [/\bpomodoro\b/, 6], [/\bfocus\b/, 3], [/\bhabits?\b/, 5], [/\bstreaks?\b/, 3],
    [/\bcount ?down\b/, 4], [/\bstopwatch\b/, 5], [/\bmeditat(?:e|ion)\b/, 4], [/\bbreath(?:e|ing)?\b/, 3],
    [/\bworkout\b/, 3], [/\binterval\b/, 2], [/\bproductiv(?:e|ity)\b/, 3], [/\bdaily\b/, 1],
  ],
  converter: [
    [/\bconvert(?:er|ing)?\b/, 5], [/\bcalculat(?:or|e)\b/, 4], [/\bunits?\b/, 3], [/\bdice\b/, 5], [/\bdie roll/, 5],
    [/\broll(?:er|ing)?\b/, 2], [/\bwheel\b/, 4], [/\bdecision\b/, 4], [/\bdecide\b/, 3], [/\bspinner\b/, 3],
    [/\bpicker\b/, 3], [/\brandom(?:izer)?\b/, 2], [/\bd(?:4|6|8|10|12|20)\b/, 4], [/\brpg\b/, 3], [/\btip\b/, 2],
    [/\bcelsius|fahrenheit|kilomet|miles?\b|pounds?\b|kilograms?\b/, 4], [/\bformula\b/, 3],
  ],
  study: [
    [/\bflash ?cards?\b/, 6], [/\bquiz(?:zes)?\b/, 5], [/\bstudy(?:ing)?\b/, 3], [/\blearn(?:ing)?\b/, 3],
    [/\bvocab(?:ulary)?\b/, 5], [/\bexams?\b/, 4], [/\bmemori[sz]e\b/, 4], [/\btrivia\b/, 4], [/\brevision\b/, 3],
    [/\bspanish|french|german|japanese|italian\b/, 2], [/\bcapitals\b/, 3], [/\bmultiplication\b/, 3],
  ],
};

const MECHANIC_PATTERNS: Array<[ArcadeMechanic, RegExp]> = [
  ['slingshot', /\bsling ?shot|\bslings?\b|\bangry ?birds?\b|\bcatapult|\blaunch(?:er|ing)?\b|\bfling\b/],
  ['flappy', /\bflapp?y\b|\bflap(?:ping|s)?\b|\bflappy ?bird/],
  ['dodger', /\bdodg(?:e|er|ing)\b|\bavoid(?:ing)?\b|\bfalling\b|\bmeteors?\b|\basteroids?\b/],
  ['brick-breaker', /\bbricks?\b|\bbreakout\b|\barkanoid\b|\bpaddle\b|\bblock breaker\b/],
  ['snake', /\bsnakes?\b|\bworms?\b|\bslither\b|\bnokia\b/],
  ['shooter', /\bshoot(?:er|ing|s)?\b|\blasers?\b|\binvaders?\b|\bbullets?\b|\bgalaga\b|\bblaster\b|\bguns?\b|\bspace ?ship\b/],
  ['gravity-flip', /\bgravity[ -]?flip|\bflip(?:ping)?(?: the)? gravity|\binvert(?:ed)? gravity|\bupside[- ]down\b|\breverse gravity/],
  ['obstacles', /\bobstacles?\b|\bwalls?\b|\brocks?\b|\bmaze\b|\bspikes?\b/],
];

const PRIMARY_MECHANICS: ArcadeMechanic[] = ['flappy', 'slingshot', 'dodger', 'brick-breaker', 'snake', 'shooter'];

const PALETTE_PATTERNS: Array<[string, RegExp]> = [
  ['paper-daylight', /\bdaylight\b|\bpaper\b|\blight (?:mode|theme)\b|\bwhite (?:theme|background)\b|\bbright theme\b/],
  ['emerald-pulse', /\bemerald\b|\bgreen\b|\bforest\b|\bmint\b|\bjade\b/],
  ['solar-ember', /\bfire\b|\bember\b|\blava\b|\bsunset\b|\borange\b|\bred\b|\bsolar\b|\bflame/],
  ['vapor-orchid', /\bpink\b|\bpastel\b|\bvapor(?:wave)?\b|\borchid\b|\bpurple\b|\bviolet\b/],
  ['cyber-cobalt', /\bcobalt\b|\bcyber\b|\bblue\b|\bnavy\b|\bocean\b/],
  ['midnight-neon', /\bneon\b|\bmidnight\b|\bcyan\b|\bsynthwave\b/],
];

const KNOWN_MODES: Array<[RegExp, string]> = [
  [/^zen$/, 'Zen'], [/^hard(?:core)?$/, 'Hard'], [/^turbo$/, 'Turbo'], [/^slow[- ]?mo(?:tion)?$/, 'Slow-Mo'],
  [/^night$/, 'Night'], [/^party$/, 'Party'], [/^study$/, 'Study'], [/^pro$/, 'Pro'], [/^easy$/, 'Easy'],
  [/^chaos$/, 'Chaos'], [/^rainbow$/, 'Rainbow'], [/^retro$/, 'Retro'], [/^kids?$/, 'Kids'], [/^insane$/, 'Insane'],
];

const NON_MODE_WORDS = new Set([
  'a', 'an', 'the', 'add', 'with', 'new', 'more', 'two', 'three', 'some', 'different', 'difficulty', 'game',
  'light', 'dark', 'color', 'colour', 'custom', 'multiple', 'fun', 'and', 'or', 'plus', 'remove', 'delete',
  'drop', 'no', 'without', 'it', 'in', 'into', 'to', 'switch', 'turn', 'use', 'make', 'enable', 'disable',
  'also', 'extra', 'theme', 'mode', 'modes', 'play', 'single', 'multiplayer', 'player', 'my', 'of', 'for',
  'is', 'on', 'off', 'full', 'screen', 'fullscreen', 'portrait', 'landscape', 'its', 'that', 'this', 'has',
  'have', 'just', 'one', 'like', 'mobile', 'focus', 'flip', 'gravity', 'normal', 'classic', 'default',
]);

const NAME_STOPWORDS = new Set([
  'I', 'Me', 'My', 'The', 'A', 'An', 'Kids', 'Fun', 'Everyone', 'Free', 'Mobile', 'Phone', 'Android', 'Iphone',
  'Beginners', 'Children', 'Toddlers', 'Practice', 'Studying', 'Tapping', 'Swiping', 'Dark', 'Light', 'Zen',
  'Hard', 'Turbo', 'Night', 'Party', 'Study', 'Pro', 'Ever', 'Two', 'Three', 'Some', 'Real', 'Now', 'Today',
  'School', 'Work', 'Class', 'Spanish', 'French', 'German', 'English', 'Math', 'Science', 'Exams', 'Exam',
  'Focus', 'Fast', 'Slow', 'Flappy', 'Angry', 'Snake', 'Space', 'Bus', 'Neon', 'Emerald', 'Cyber', 'Me.',
]);

// ---------------------------------------------------------------------------
// Trait extraction helpers (exported for evolveToy)
// ---------------------------------------------------------------------------

function firstIndex(text: string, re: RegExp): number {
  const m = re.exec(text);
  return m ? m.index : -1;
}

/**
 * Detects arcade mechanics in mention order. Mashups are any prompt with two
 * or more mechanics ("flappy bird + angry birds", "snake + shooter").
 */
export function detectMechanics(lower: string): ArcadeMechanic[] {
  // "angry birds" should not count as a flappy bird.
  const scrubbed = lower.replace(/\bangry ?birds?\b/g, (m) => m.replace(/bird/, 'b!rd'));
  const found: Array<[ArcadeMechanic, number]> = [];
  for (const [mech, re] of MECHANIC_PATTERNS) {
    const idx = firstIndex(mech === 'slingshot' ? lower : scrubbed, re);
    if (idx >= 0) found.push([mech, idx]);
  }
  // A lone "bird" without "angry" implies a flappy-style flyer.
  if (!found.some(([m]) => m === 'flappy')) {
    const birdIdx = firstIndex(scrubbed, /\bbirds?\b/);
    if (birdIdx >= 0) found.push(['flappy', birdIdx]);
  }
  found.sort((a, b) => a[1] - b[1]);
  return found.map(([m]) => m);
}

function primaryOf(mechanics: ArcadeMechanic[]): ArcadeMechanic | undefined {
  return mechanics.find((m) => PRIMARY_MECHANICS.includes(m));
}

export function detectGravityMultiplier(lower: string): number {
  if (/\b(?:zero|no) gravity\b|\bweightless\b/.test(lower)) return 0.15;
  if (/\bhalf (?:the )?gravity\b/.test(lower)) return 0.5;
  if (/\bdouble (?:the )?gravity\b|\b2x gravity\b/.test(lower)) return 2;
  if (/\b(?:lower|less|weaker|reduce[ds]?|decrease[ds]?)(?: the)? gravity\b|\bgravity (?:lower|down)\b/.test(lower)) return 0.6;
  if (/\b(?:higher|more|stronger|increase[ds]?|heavier)(?: the)? gravity\b|\bgravity (?:higher|up)\b/.test(lower)) return 1.5;
  if (/\blow[- ]gravity\b|\bmoon\b|\bfloaty\b|\bfloating\b/.test(lower)) return 0.5;
  if (/\bhigh[- ]gravity\b|\bheavy gravity\b|\bjupiter\b/.test(lower)) return 1.8;
  return 1;
}

export function detectSpeedMultiplier(lower: string): number {
  const nx = /\b(\d+(?:\.\d+)?)\s*[x×]\s*(?:speed|faster|as fast)?/.exec(lower);
  if (nx && /speed|fast|quick|\d\s*[x×]\s*$/.test(lower.slice(nx.index, nx.index + 24))) {
    const n = Number(nx[1]);
    if (n > 0 && n <= 5) return n;
  }
  if (/\bdouble(?: the)? speed\b|\btwice as fast\b|\bdouble[- ]?time\b/.test(lower)) return 2;
  if (/\bhalf(?: the)? speed\b|\bhalf as fast\b/.test(lower)) return 0.5;
  if (/\b(?:triple|3x)(?: the)? speed\b/.test(lower)) return 3;
  if (/\b(?:faster|speed (?:it )?up|more speed|quicker|speedy|hyper)\b/.test(lower)) return 1.4;
  if (/\b(?:slower|slow (?:it )?down|chill(?:er)?|relax(?:ed|ing)?|calm(?:er)?|less speed)\b/.test(lower)) return 0.7;
  return 1;
}

export function detectPalette(lower: string): { paletteHint?: string; themeModeHint?: 'dark' | 'light' } {
  let themeModeHint: 'dark' | 'light' | undefined;
  if (/\blight (?:mode|theme)\b|\bdaylight\b|\bbright (?:mode|theme)\b|\bwhite background\b/.test(lower)) themeModeHint = 'light';
  else if (/\bdark (?:mode|theme)\b|\bblack background\b/.test(lower)) themeModeHint = 'dark';
  let paletteHint: string | undefined;
  let best = Infinity;
  for (const [id, re] of PALETTE_PATTERNS) {
    if (id === 'paper-daylight') continue;
    const idx = firstIndex(lower, re);
    if (idx >= 0 && idx < best) {
      best = idx;
      paletteHint = id;
    }
  }
  if (!paletteHint && themeModeHint === 'light') paletteHint = 'paper-daylight';
  return { paletteHint, themeModeHint };
}

export function detectButtonLayout(lower: string): ButtonLayout | undefined {
  const ctl = '(?:buttons?|controls?|toolbar|menu|control bar|ui)';
  if (new RegExp(`\\bminimal\\b|\\bhide (?:the )?${ctl}|\\bless clutter|\\bclean(?:er)? ui\\b|\\bno ${ctl}`).test(lower)) return 'minimal';
  if (new RegExp(`${ctl}[^.,;]{0,24}\\b(?:floating|right(?: side)?|side)\\b|\\b(?:floating|right[- ]side|side) ${ctl}`).test(lower)) return 'floating-right';
  if (new RegExp(`${ctl}[^.,;]{0,24}\\b(?:top|up top|header)\\b|\\btop ${ctl}`).test(lower)) return 'top';
  if (new RegExp(`${ctl}[^.,;]{0,24}\\b(?:bottom|down below|footer)\\b|\\bbottom ${ctl}`).test(lower)) return 'bottom';
  return undefined;
}

export function detectCreatorName(prompt: string): string | undefined {
  const patterns = [
    /\b(?:made|built|designed|created)\s+(?:for|by)\s+(?:my\s+(?:\w+\s+)?)?([A-Z][a-zA-Z'-]{1,20})/,
    /\b(?:for|by)\s+(?:my\s+(?:son|daughter|friend|brother|sister|kid|niece|nephew|partner|wife|husband|mom|dad|buddy)\s+)?([A-Z][a-zA-Z-]{1,20})\b/,
    /\b([A-Z][a-zA-Z-]{1,20})'s\s+(?!own\b)\w+/,
  ];
  for (const re of patterns) {
    const g = new RegExp(re.source, 'g');
    let m: RegExpExecArray | null;
    while ((m = g.exec(prompt))) {
      const name = m[1].replace(/'s$/, '');
      if (!NAME_STOPWORDS.has(name) && !/^[A-Z]+$/.test(name)) return name;
    }
  }
  return undefined;
}

function canonicalMode(token: string): string | undefined {
  const t = token.trim().toLowerCase().replace(/[^a-z0-9 -]/g, '');
  if (!t || NON_MODE_WORDS.has(t) || t.length > 18) return undefined;
  for (const [re, name] of KNOWN_MODES) if (re.test(t)) return name;
  if (t.split(/\s+/).length > 2) return undefined;
  return t
    .split(/[\s-]+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('-');
}

function splitModeList(list: string): string[] {
  return list
    .split(/\s*(?:,|\band\b|&|\+|\/)\s*/)
    .map((s) => s.replace(/^(?:a|an|the|add|with|new|plus|also)\s+/g, '').trim())
    .filter(Boolean);
}

/**
 * Detects custom modes ("add Zen mode", "zen and hard modes", "modes: Turbo, Party")
 * and modes the user asks to remove.
 */
export function detectModes(lower: string): { added: string[]; removed: string[] } {
  const added: string[] = [];
  const removed: string[] = [];
  const push = (arr: string[], raw: string) => {
    const name = canonicalMode(raw);
    if (name && !arr.includes(name)) arr.push(name);
  };
  const clauses = lower.split(/[.;!?]|,\s*(?=(?:and\s+)?(?:make|switch|move|rename|add|remove|use|turn|change|lower|raise|set)\b)/);
  for (const clause of clauses) {
    const isRemove = /\b(?:remove|delete|drop|get rid of|without|no more)\b/.test(clause);
    const target = isRemove ? removed : added;
    const listRe = /((?:[a-z][\w-]*(?:\s+[a-z][\w-]*)?\s*(?:,|\band\b|&|\+|\/)\s*)*[a-z][\w-]*(?:\s[a-z][\w-]*)?)\s+modes?\b/g;
    let m: RegExpExecArray | null;
    while ((m = listRe.exec(clause))) {
      const parts = splitModeList(m[1]);
      // Only the trailing word(s) before "mode" are reliable for single items.
      for (const part of parts) {
        const words = part.split(/\s+/);
        const candidate = words.length > 1 && !KNOWN_MODES.some(([re]) => re.test(words.join(' ')))
          ? words[words.length - 1]
          : part;
        push(target, candidate);
      }
    }
    const afterRe = /\bmodes?\s*(?::|called|named|like|such as)\s*([a-z][\w\s,&+/-]{0,60})/g;
    while ((m = afterRe.exec(clause))) {
      for (const part of splitModeList(m[1].split(/\b(?:to|for|that|which|so)\b/)[0])) push(target, part);
    }
    // Known mode words mentioned without the word "mode" ("slow-mo", "turbo boost").
    if (/\bslow[- ]?mo(?:tion)?\b/.test(clause)) push(target, 'slow-mo');
  }
  return {
    added: added.filter((m) => !removed.includes(m)),
    removed,
  };
}

export function detectExplicitTitle(prompt: string): string | undefined {
  const re = /\b(?:rename(?:d)?(?:\s+it)?\s+(?:to|as)|call(?:ed)?(?:\s+it)?|name(?:d)?(?:\s+it)?|titled?(?:\s+it)?|retitle(?:\s+it)?(?:\s+(?:to|as))?)\s+["“'‘]?([A-Za-z0-9][^"”'’,.!?;:\n]{0,38}?)["”'’]?(?=\s+(?:and|with|that|where|but|so)\b|[,.!?;:\n]|$)/i;
  const m = re.exec(prompt);
  if (!m) return undefined;
  const title = m[1].trim();
  if (!title || /^(?:it|a|an|the|something)$/i.test(title)) return undefined;
  return title
    .split(/\s+/)
    .map((w) => (w.length > 2 || /^[A-Z]/.test(w) ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(' ');
}

export function detectPuzzleSubject(lower: string): PuzzleSubject | undefined {
  if (/\bs[ou]dok[ou]|\b9\s*x\s*9\b|\bnumber ?puzzle\b/.test(lower)) return 'sudoku';
  if (/\b2048\b|\bsliding ?tile|\bmerge ?tile/.test(lower)) return '2048';
  if (/\bmines? ?sweeper|\bminefield\b|\bmines?\b/.test(lower)) return 'minesweeper';
  if (/\bmemory\b|\bmatching\b|\bpairs\b|\bflip ?card/.test(lower)) return 'memory';
  return undefined;
}

export function detectPhysicsSubject(lower: string): PhysicsSubject | undefined {
  if (/\bpendul/.test(lower)) return 'pendulum';
  if (/\brobot|\bwalk(?:er|ers|ing)\b|\bcreatures?\b|\blegs?\b/.test(lower)) return 'walker';
  if (/\borbit|\bplanet|\bsolar|\bblack holes?\b|\bgravity wells?\b|\bstars?\b/.test(lower)) return 'orbit';
  if (/\bsprings?\b|\bjelly|\bsoft ?bod|\bblobs?\b/.test(lower)) return 'spring';
  if (/\bbounc|\bballs?\b/.test(lower)) return 'bounce';
  if (/\bplinko\b|\bpegs?\b|\bgravity sandbox\b/.test(lower)) return 'gravity';
  return undefined;
}

export function detectAudioSubject(lower: string): AudioSubject | undefined {
  if (/\btheremin\b|\bxy pad\b|\bpad\b|\bambient\b/.test(lower)) return 'theremin';
  if (/\bpiano\b|\bkeys\b|\bkeyboard\b|\bxylophone\b|\bmelod/.test(lower)) return 'piano';
  if (/\bdrums?\b|\bdrum machine\b|\b808\b|\bpercussion/.test(lower)) return 'drum';
  if (/\bbeat ?(?:maker|lab)\b|\bsequencer\b/.test(lower)) return 'beat';
  return undefined;
}

export function detectArtSubject(lower: string): ArtSubject | undefined {
  if (/\bpixel|\b8-?bit\b|\bsprite/.test(lower)) return 'pixel';
  if (/\bfluid|\bglow|\bneon trails?|\blight ?paint|\bsmoke|\bink\b/.test(lower)) return 'fluid';
  if (/\bmandala|\bsymmetr|\bkaleidoscope/.test(lower)) return 'mandala';
  return undefined;
}

export function detectTimerSubject(lower: string): TimerSubject | undefined {
  if (/\bhabits?\b|\bstreaks?\b|\btracker\b|\bdaily\b/.test(lower) && !/\bpomodoro\b/.test(lower)) return 'habit';
  if (/\bcount ?down\b|\bstopwatch\b|\bmeditat|\bbreath/.test(lower)) return 'countdown';
  if (/\bpomodoro\b|\bfocus\b/.test(lower)) return 'pomodoro';
  return undefined;
}

export function detectConverterSubject(lower: string): ConverterSubject | undefined {
  if (/\bdice\b|\bd(?:4|6|8|10|12|20)\b|\brpg\b|\broll/.test(lower)) return 'dice';
  if (/\bconvert|\bunits?\b|\bcalculat|\bformula|\bcelsius|\bfahrenheit|\bmiles?\b|\bkilo/.test(lower)) return 'units';
  if (/\bwheel\b|\bdecision\b|\bdecide\b|\bspinner\b|\bpicker\b/.test(lower)) return 'wheel';
  return undefined;
}

export function detectStudyTopic(lower: string): string | undefined {
  const known: Array<[RegExp, string]> = [
    [/\bspanish\b/, 'Spanish'], [/\bfrench\b/, 'French'], [/\bgerman\b/, 'German'], [/\bjapanese\b/, 'Japanese'],
    [/\bcapitals?\b|\bgeography\b|\bcountries\b/, 'Capitals'], [/\belements?\b|\bchemistry\b|\bperiodic\b/, 'Chemistry'],
    [/\bmultiplication\b|\btimes tables?\b|\bmath\b|\barithmetic\b/, 'Math'], [/\bjavascript\b|\bcoding\b|\bprogramming\b/, 'Coding'],
    [/\bspace\b|\bplanets?\b|\bastronomy\b/, 'Space'], [/\bbiology\b|\banatomy\b/, 'Biology'],
  ];
  for (const [re, topic] of known) if (re.test(lower)) return topic;
  const m = /\b(?:flash ?cards?|quiz|study|learn(?:ing)?|vocab\w*)\s+(?:for|about|on|of)\s+([a-z][a-z ]{2,24})/.exec(lower);
  if (m) return m[1].trim().split(/\s+/).slice(0, 3).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
  return undefined;
}

function scoreArchetypes(lower: string, mechanics: ArcadeMechanic[]): Record<ToyArchetype, number> {
  const scores = { arcade: 0, puzzle: 0, physics: 0, music: 0, art: 0, timer: 0, converter: 0, study: 0 } as Record<ToyArchetype, number>;
  for (const key of Object.keys(ARCHETYPE_SIGNALS) as ToyArchetype[]) {
    for (const [re, w] of ARCHETYPE_SIGNALS[key]) if (re.test(lower)) scores[key] += w;
  }
  const primaries = mechanics.filter((m) => PRIMARY_MECHANICS.includes(m)).length;
  scores.arcade += primaries * 5;
  if (mechanics.includes('gravity-flip')) scores.arcade += 3;
  return scores;
}

const CATEGORY_TO_ARCHETYPE: Record<ToyCategory, ToyArchetype> = {
  game: 'arcade',
  physics: 'physics',
  music: 'music',
  art: 'art',
  utility: 'timer',
  'ai-sim': 'physics',
};

export function archetypeToCategory(archetype: ToyArchetype): ToyCategory {
  switch (archetype) {
    case 'arcade':
    case 'puzzle':
      return 'game';
    case 'physics': return 'physics';
    case 'music': return 'music';
    case 'art': return 'art';
    default: return 'utility';
  }
}

const KNOWN_ACRONYMS = new Set([
  'PDF', 'AI', 'ML', 'NN', 'RL', 'RPG', '3D', '2D', 'UI', 'UX', 'QR', 'BPM',
  'SQL', 'JSON', 'CSV', 'HTML', 'CSS', 'URL', 'API', 'RGB', 'HEX', 'XP', 'FPS',
  'SVG', 'OCR', 'RSS', 'OS', 'GPS', 'BMI', 'TV', 'DJ', 'HTTP', 'REST',
]);

const TITLE_JOINER_WORDS = new Set(['of', 'to', 'for', 'and', 'in', 'on', 'by', 'or', 'vs']);

const LEADING_FILLER_RE =
  /^(?:please|can\s+you|could\s+you|would\s+you|i\s+want\s+to|i\s+want|i\s+need|i['’]?d\s+like\s+to|i['’]?d\s+like|make\s+me|make|create\s+me|create|build\s+me|build|generate\s+me|generate|write\s+me|write|design\s+me|design|give\s+me|help\s+me(?:\s+build)?|a\s+new|an|a|the|my|new|quick|simple|mini|small|tiny|cool|good|great|best|playable|interactive|custom|working|full)\s+/i;

/**
 * Derives a clean, concise 1-4 word title directly from any plain-English prompt
 * ("make me a pdf reader with bookmarks" -> "PDF Reader", "chess game" -> "Chess Game").
 */
export function deriveTitleFromPrompt(prompt: string): string {
  let clean = prompt.trim().replace(/^["“'‘]+|["”'’]+$/g, '');
  // Strip explicit "for my son Alex" / trailing modifier clauses before trimming filler.
  clean = clean
    .replace(
      /\s+(?:with|that|which|where|using|featuring|including|that\s+has|for\s+(?:my|me|myself|[A-Z][a-zA-Z-]{1,20})|in\s+(?:dark|light|neon|emerald|cobalt|paper|moon|low|normal)|and\s+(?:move|add|switch|make|put|use|include|change))\b[\s\S]*$/i,
      '',
    )
    .replace(/[.!?;:,]+$/, '')
    .trim();

  for (let i = 0; i < 8; i += 1) {
    const next = clean.replace(LEADING_FILLER_RE, '').trim();
    if (next === clean) break;
    clean = next;
  }

  let rawWords = clean
    .replace(/[^\w\s&+/-]/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^[-+/]+|[-+/]+$/g, ''))
    .filter(Boolean);

  // Drop generic trailing "app" / "toy" / "tool" when 2+ meaningful words remain.
  if (rawWords.length >= 3 && /^(?:app|toy|tool)$/i.test(rawWords[rawWords.length - 1])) {
    rawWords = rawWords.slice(0, -1);
  }

  if (rawWords.length === 0) return 'Custom App';

  const formatted: string[] = [];
  for (let i = 0; i < Math.min(4, rawWords.length); i += 1) {
    const w = rawWords[i];
    const upper = w.toUpperCase();
    let word: string;
    if (KNOWN_ACRONYMS.has(upper)) {
      word = upper;
    } else if (i > 0 && TITLE_JOINER_WORDS.has(w.toLowerCase())) {
      word = w.toLowerCase();
    } else if (w.includes('-') || w.includes('/')) {
      word = w
        .split(/([-/])/)
        .map((part) => {
          if (part === '-' || part === '/') return part;
          const pu = part.toUpperCase();
          return KNOWN_ACRONYMS.has(pu) ? pu : part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
        })
        .join('');
    } else {
      word = w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    }
    const candidate = [...formatted, word].join(' ');
    if (formatted.length > 0 && candidate.length > 32) break;
    formatted.push(word);
  }

  const out = formatted.join(' ').trim();
  return out ? out.slice(0, 32).trim() : 'Custom App';
}

const DOMAIN_ICON_PATTERNS: Array<[RegExp, string]> = [
  [/\b(?:pdf|docs?|documents?|markdown|notes?|journal|diary|wiki|writer|editor|reader|notepad)\b/i, 'file-text'],
  [/\b(?:chess|king|queen|crown|royal|checkmate)\b/i, 'crown'],
  [/\b(?:budget|expense|expenses|finance|money|invoice|ledger|crypto|bank|wallet|spend|spending)\b/i, 'wallet'],
  [/\b(?:todo|to-do|tasks?|kanban|checklists?|planners?|sprint|habits?|streaks?)\b/i, 'check-square'],
  [/\b(?:calendar|schedule|agenda|events?|dates?)\b/i, 'calendar'],
  [/\b(?:calc|calculator|math|equation|matrix|formulas?|convert(?:er)?|units?)\b/i, 'calculator'],
  [/\b(?:weather|forecast|rain|temperature|climate)\b/i, 'cloud'],
  [/\b(?:code|json|regex|sql|terminal|cli|diff|git|api|dev|yaml)\b/i, 'terminal'],
  [/\b(?:recipe|recipes|cook|cooking|meal|food|coffee|kitchen|menu)\b/i, 'utensils'],
  [/\b(?:workout|fitness|gym|health|calorie|heart|pulse|bmi)\b/i, 'activity'],
  [/\b(?:chat|message|mail|inbox|comment)\b/i, 'message-square'],
  [/\b(?:qr|barcode|scan|camera)\b/i, 'qr-code'],
  [/\b(?:map|compass|travel|route|gps|navigation)\b/i, 'compass'],
  [/\b(?:wordle|crossword|typing|words?|anagram|spell)\b/i, 'type'],
  [/\b(?:chart|charts|dashboard|analytics|stocks?|metrics?|graphs?|plot)\b/i, 'bar-chart'],
  [/\b(?:s[ou]dok[ou]|2048|mines? ?sweeper|tetris|tic[- ]?tac[- ]?toe|puzzles?|grids?|board|connect ?4|maze)\b/i, 'grid'],
  [/\b(?:cards?|solitaire|poker|blackjack|memory|deck|uno)\b/i, 'layers'],
  [/\b(?:timer|pomodoro|stopwatch|countdown|clock|alarm|focus|meditat|breath)\b/i, 'timer'],
  [/\b(?:music|piano|drums?|synth|beats?|sequencer|theremin|chords?|audio|sound|metronome)\b/i, 'music'],
  [/\b(?:draw|drawing|paint|painter|pixel|mandala|sketch|doodle|brush|fluid|art|canvas|spirograph)\b/i, 'palette'],
  [/\b(?:orbit|planet|gravity|solar|pendulum|physics|spring|bounce|ragdoll)\b/i, 'orbit'],
  [/\b(?:robot|robots|robotics|walker|neural|ai|ml|bot|agent)\b/i, 'bot'],
  [/\b(?:flash ?cards?|quiz|study|learn|vocab|exam|trivia|book)\b/i, 'book-open'],
  [/\b(?:dice|d(?:4|6|8|10|12|20)|rpg|wheel|spinner|random)\b/i, 'dices'],
  [/\b(?:shooter|space|rocket|laser|invader|asteroid|galaga|blaster)\b/i, 'rocket'],
  [/\b(?:flapp?y|slingshot|angry ?birds?|bird)\b/i, 'flame'],
  [/\b(?:snake|brick|breakout|arcade|pong|platformer|runner|dodg(?:e|er)|game)\b/i, 'gamepad'],
];

/**
 * Chooses a semantic Lucide icon key matching the user's prompt so unrelated
 * apps never all share a fallback comic/meteor icon.
 */
export function inferIconFromPrompt(
  prompt: string,
  archetype: ToyArchetype,
  matchedKnownArchetype: boolean,
  subjects?: {
    puzzle?: PuzzleSubject;
    physics?: PhysicsSubject;
    audio?: AudioSubject;
    art?: ArtSubject;
    timer?: TimerSubject;
    converter?: ConverterSubject;
    primaryMechanic?: ArcadeMechanic;
  },
): string {
  for (const [re, iconKey] of DOMAIN_ICON_PATTERNS) {
    if (re.test(prompt)) return iconKey;
  }
  if (!matchedKnownArchetype) return 'app-window';
  switch (archetype) {
    case 'arcade':
      if (subjects?.primaryMechanic === 'flappy' || subjects?.primaryMechanic === 'slingshot') return 'flame';
      if (subjects?.primaryMechanic === 'shooter') return 'rocket';
      return 'gamepad';
    case 'puzzle':
      return subjects?.puzzle === 'memory' ? 'layers' : 'grid';
    case 'physics':
      return subjects?.physics === 'walker' || subjects?.physics === 'spring' ? 'bot' : 'orbit';
    case 'music':
      return 'music';
    case 'art':
      return 'palette';
    case 'timer':
      return subjects?.timer === 'habit' ? 'check-square' : 'timer';
    case 'converter':
      return subjects?.converter === 'units' ? 'calculator' : 'dices';
    case 'study':
      return 'book-open';
    default:
      return 'app-window';
  }
}

const MECHANIC_WORD: Record<ArcadeMechanic, string> = {
  flappy: 'Flappy', slingshot: 'Sling', dodger: 'Dodge', 'brick-breaker': 'Brick', snake: 'Snake',
  shooter: 'Blaster', 'gravity-flip': 'Flip', obstacles: 'Maze',
};
const MECHANIC_SOLO_TITLE: Record<ArcadeMechanic, string> = {
  flappy: 'Flappy Flight', slingshot: 'Sling Smash', dodger: 'Dodge Rush', 'brick-breaker': 'Brick Breaker',
  snake: 'Snake Trail', shooter: 'Star Blaster', 'gravity-flip': 'Gravity Flip', obstacles: 'Maze Runner',
};

function suggestTitleAndIcon(
  prompt: string,
  t: Omit<ExtractedTraits, 'suggestedTitle' | 'suggestedIcon'>,
): [string, string] {
  const icon = inferIconFromPrompt(prompt, t.archetype, t.matchedKnownArchetype, {
    puzzle: t.puzzleSubject,
    physics: t.physicsSubject,
    audio: t.audioSubject,
    art: t.artSubject,
    timer: t.timerSubject,
    converter: t.converterSubject,
    primaryMechanic: primaryOf(t.mechanics),
  });
  if (t.explicitTitle) return [t.explicitTitle, icon];
  if (!t.matchedKnownArchetype) return [deriveTitleFromPrompt(prompt), icon];

  switch (t.archetype) {
    case 'arcade': {
      const prim = primaryOf(t.mechanics);
      if (!prim) return [deriveTitleFromPrompt(prompt), icon];
      const others = t.mechanics.filter((m) => m !== prim);
      if (others.length) return [`${MECHANIC_WORD[prim]} ${MECHANIC_WORD[others[0]]}`, icon];
      return [MECHANIC_SOLO_TITLE[prim], icon];
    }
    case 'puzzle': {
      const detected = detectPuzzleSubject(prompt.toLowerCase());
      if (!detected) return [deriveTitleFromPrompt(prompt), icon];
      const map: Record<PuzzleSubject, string> = {
        sudoku: 'Sudoku 9×9', '2048': '2048 Merge', minesweeper: 'Minesweeper', memory: 'Memory Match',
      };
      return [map[detected], icon];
    }
    case 'physics': {
      const detected = detectPhysicsSubject(prompt.toLowerCase());
      if (!detected) return [deriveTitleFromPrompt(prompt), icon];
      const map: Record<PhysicsSubject, string> = {
        orbit: 'Orbit Lab', pendulum: 'Pendulum Lab', walker: 'Robo Walker',
        spring: 'Spring Bots', bounce: 'Bounce Lab', gravity: 'Gravity Sandbox',
      };
      return [map[detected], icon];
    }
    case 'music': {
      const detected = detectAudioSubject(prompt.toLowerCase());
      if (!detected) return [deriveTitleFromPrompt(prompt), icon];
      const map: Record<AudioSubject, string> = {
        drum: 'Drum Machine', piano: 'Pocket Piano', theremin: 'Theremin Pad', beat: 'Beat Lab',
      };
      return [map[detected], icon];
    }
    case 'art': {
      const detected = detectArtSubject(prompt.toLowerCase());
      if (!detected) return [deriveTitleFromPrompt(prompt), icon];
      const map: Record<ArtSubject, string> = {
        mandala: 'Mandala Studio', pixel: 'Pixel Studio', fluid: 'Glow Painter',
      };
      return [map[detected], icon];
    }
    case 'timer': {
      const detected = detectTimerSubject(prompt.toLowerCase());
      if (!detected) return [deriveTitleFromPrompt(prompt), icon];
      const map: Record<TimerSubject, string> = {
        pomodoro: 'Focus Timer', habit: 'Habit Streaks', countdown: 'Countdown',
      };
      return [map[detected], icon];
    }
    case 'converter': {
      const detected = detectConverterSubject(prompt.toLowerCase());
      if (!detected) return [deriveTitleFromPrompt(prompt), icon];
      const map: Record<ConverterSubject, string> = {
        wheel: 'Decision Wheel', dice: 'Dice Roller', units: 'Unit Converter',
      };
      return [map[detected], icon];
    }
    case 'study':
      return [t.studyTopic ? `${t.studyTopic} Flashcards` : deriveTitleFromPrompt(prompt), icon];
  }
}

/**
 * Extracts every trait the synthesizer cares about from a plain-English prompt.
 */
export function extractTraits(prompt: string, categoryHint?: ToyCategory): ExtractedTraits {
  const lower = prompt.toLowerCase();
  const mechanics = detectMechanics(lower);
  const scores = scoreArchetypes(lower, mechanics);
  if (categoryHint) scores[CATEGORY_TO_ARCHETYPE[categoryHint]] += 2.5;

  let archetype: ToyArchetype = categoryHint ? CATEGORY_TO_ARCHETYPE[categoryHint] : 'arcade';
  let best = -1;
  // Ties resolve in declaration order, with the hinted archetype pre-boosted.
  for (const key of Object.keys(scores) as ToyArchetype[]) {
    if (scores[key] > best) {
      best = scores[key];
      archetype = key;
    }
  }
  if (best <= 0) archetype = categoryHint ? CATEGORY_TO_ARCHETYPE[categoryHint] : 'arcade';
  if (categoryHint === 'utility' && !['timer', 'converter', 'study'].includes(archetype) && best < 6) {
    archetype = scores.converter > scores.timer ? 'converter' : scores.study > scores.timer ? 'study' : 'timer';
  }

  const matchedKnownArchetype =
    archetype === 'arcade'
      ? mechanics.length > 0 ||
        /\b(?:arcade|runner|platformer|pong|invaders|asteroid|breakout|arkanoid|flappy|slingshot|dodger|snake|shooter|blaster)\b/.test(
          lower,
        )
      : scores[archetype] > (categoryHint && CATEGORY_TO_ARCHETYPE[categoryHint] === archetype ? 2.5 : 0);

  let arcadeMechanics: ArcadeMechanic[] = [];
  if (archetype === 'arcade') {
    arcadeMechanics = [...mechanics];
    if (!primaryOf(arcadeMechanics)) {
      const fallback: ArcadeMechanic = /\b(?:runner|jump|fly|flying|wings?)\b/.test(lower) ? 'flappy' : 'dodger';
      arcadeMechanics.unshift(fallback);
    } else {
      // Primary mechanic first, keeping relative order for the rest.
      const prim = primaryOf(arcadeMechanics)!;
      arcadeMechanics = [prim, ...arcadeMechanics.filter((m) => m !== prim)];
    }
  }

  const puzzleSubject = archetype === 'puzzle' ? detectPuzzleSubject(lower) ?? 'sudoku' : undefined;
  const physicsSubject = archetype === 'physics'
    ? detectPhysicsSubject(lower) ?? (categoryHint === 'ai-sim' ? 'walker' : 'gravity')
    : undefined;
  const audioSubject = archetype === 'music' ? detectAudioSubject(lower) ?? 'beat' : undefined;
  const artSubject = archetype === 'art' ? detectArtSubject(lower) ?? 'mandala' : undefined;
  const timerSubject = archetype === 'timer' ? detectTimerSubject(lower) ?? 'pomodoro' : undefined;
  const converterSubject = archetype === 'converter' ? detectConverterSubject(lower) ?? 'wheel' : undefined;

  const modes = detectModes(lower);
  const palette = detectPalette(lower);
  const explicitTitle = detectExplicitTitle(prompt);
  const base: Omit<ExtractedTraits, 'suggestedTitle' | 'suggestedIcon'> = {
    archetype,
    matchedKnownArchetype,
    mechanics: arcadeMechanics,
    isMashup: arcadeMechanics.length > 1,
    gravityMultiplier: detectGravityMultiplier(lower),
    speedMultiplier: detectSpeedMultiplier(lower),
    paletteHint: palette.paletteHint,
    themeModeHint: palette.themeModeHint,
    buttonLayoutHint: detectButtonLayout(lower),
    creatorName: detectCreatorName(prompt),
    customModes: modes.added,
    removedModes: modes.removed,
    explicitTitle,
    puzzleSubject,
    physicsSubject,
    audioSubject,
    artSubject,
    timerSubject,
    converterSubject,
    studyTopic: archetype === 'study' ? detectStudyTopic(lower) : undefined,
    powerups: /\bpower[- ]?ups?\b|\bshields?\b|\bboosts?\b/.test(lower),
    wantsSfx: /\bsfx\b|\bsound(?:s| effects)?\b|\baudio\b|\bmusic\b/.test(lower),
    wantsHaptics: /\bhaptics?\b|\bvibrat(?:e|ion)\b|\brumble\b/.test(lower),
  };
  const [suggestedTitle, suggestedIcon] = suggestTitleAndIcon(prompt, base);
  return { ...base, suggestedTitle: explicitTitle ?? suggestedTitle, suggestedIcon };
}

const ARCHETYPE_SKILL: Record<ToyArchetype, SkillId> = {
  arcade: 'arcade-2d',
  puzzle: 'utility-studio',
  physics: 'physics-sandbox',
  music: 'audio-synth',
  art: 'canvas-art',
  timer: 'utility-studio',
  converter: 'utility-studio',
  study: 'utility-studio',
};

const GENERAL_GAME_HINT_RE =
  /\b(?:game|chess|tetris|wordle|solitaire|checkers|poker|blackjack|tic[- ]?tac[- ]?toe|crossword|battleship|connect ?4|uno|mahjong|othello|reversi)\b/i;

/**
 * Picks the curated skills, toy category and traits for a prompt.
 */
export function routeSkills(prompt: string, categoryHint?: ToyCategory): RouteResult {
  const traits = extractTraits(prompt, categoryHint);
  if (!traits.matchedKnownArchetype) {
    const category: ToyCategory =
      categoryHint ?? (GENERAL_GAME_HINT_RE.test(prompt) ? 'game' : 'utility');
    return {
      skills: ['mobile-os-ux', 'personal-customizer', 'utility-studio', 'offline-vault'],
      category,
      traits,
    };
  }
  const skills: SkillId[] = ['mobile-os-ux', 'personal-customizer', ARCHETYPE_SKILL[traits.archetype]];
  if (traits.archetype === 'arcade' || traits.archetype === 'puzzle' || traits.archetype === 'timer' || traits.wantsSfx) {
    skills.push('audio-synth');
  }
  if (traits.archetype === 'physics' && /\b(?:draw|paint|trails?)\b/.test(prompt.toLowerCase())) skills.push('canvas-art');
  if (['arcade', 'puzzle', 'music', 'timer', 'converter', 'study'].includes(traits.archetype)) skills.push('offline-vault');
  const unique = skills.filter((s, i) => skills.indexOf(s) === i);
  const category: ToyCategory = categoryHint === 'ai-sim' && traits.archetype === 'physics'
    ? 'ai-sim'
    : archetypeToCategory(traits.archetype);
  return { skills: unique, category, traits };
}

export interface IntakeChip {
  id: string;
  label: string;
  emoji: string;
  /** Text appended to the user's prompt when the chip is tapped. */
  promptFragment: string;
}

const COMMON_CHIPS: IntakeChip[] = [
  { id: 'zen', label: 'Zen Mode', emoji: '🧘', promptFragment: 'add Zen mode' },
  { id: 'turbo', label: 'Turbo Mode', emoji: '⚡', promptFragment: 'add Turbo mode' },
  { id: 'top-controls', label: 'Top Controls', emoji: '⬆️', promptFragment: 'move buttons to top' },
  { id: 'side-controls', label: 'Side Controls', emoji: '➡️', promptFragment: 'floating controls on the right side' },
  { id: 'light', label: 'Light Mode', emoji: '☀️', promptFragment: 'switch to light mode' },
  { id: 'neon', label: 'Neon Palette', emoji: '💡', promptFragment: 'neon colors' },
  { id: 'emerald', label: 'Emerald Theme', emoji: '💚', promptFragment: 'emerald green theme' },
  { id: 'party', label: 'Party Mode', emoji: '🎉', promptFragment: 'add Party mode' },
  { id: 'haptics', label: 'Haptics + SFX', emoji: '📳', promptFragment: 'with haptics and sound effects' },
];

const CATEGORY_CHIPS: Partial<Record<ToyCategory, IntakeChip[]>> = {
  game: [
    { id: 'speed-2x', label: '2× Speed', emoji: '⏩', promptFragment: '2x speed' },
    { id: 'low-gravity', label: 'Low Gravity', emoji: '🪶', promptFragment: 'low gravity' },
    { id: 'powerups', label: 'Power-ups', emoji: '🛡️', promptFragment: 'add powerups' },
    { id: 'hard', label: 'Hard Mode', emoji: '💀', promptFragment: 'add Hard mode' },
    { id: 'mashup-shooter', label: '+ Shooting', emoji: '🔫', promptFragment: 'plus shooter mechanics' },
  ],
  physics: [
    { id: 'low-gravity', label: 'Low Gravity', emoji: '🪶', promptFragment: 'low gravity' },
    { id: 'slow-mo', label: 'Slow-Mo', emoji: '🐢', promptFragment: 'add Slow-Mo mode' },
    { id: 'orbit', label: 'Orbits', emoji: '🪐', promptFragment: 'with orbiting planets' },
    { id: 'robots', label: 'Robot Walkers', emoji: '🤖', promptFragment: 'with spring robot walkers' },
  ],
  music: [
    { id: 'drums', label: 'Drum Kit', emoji: '🥁', promptFragment: 'drum machine' },
    { id: 'piano', label: 'Piano Keys', emoji: '🎹', promptFragment: 'piano keyboard' },
    { id: 'night', label: 'Night Mode', emoji: '🌙', promptFragment: 'add Night mode' },
  ],
  art: [
    { id: 'mandala', label: 'Mandala', emoji: '🌸', promptFragment: 'mandala symmetry brush' },
    { id: 'pixel', label: 'Pixel Art', emoji: '👾', promptFragment: 'pixel art grid' },
    { id: 'glow', label: 'Glow Trails', emoji: '✨', promptFragment: 'glowing fluid trails' },
  ],
  utility: [
    { id: 'study', label: 'Study Mode', emoji: '📚', promptFragment: 'add Study mode' },
    { id: 'streaks', label: 'Streaks', emoji: '🔥', promptFragment: 'track daily streaks' },
    { id: 'minimal', label: 'Minimal UI', emoji: '🫧', promptFragment: 'minimal controls' },
  ],
  'ai-sim': [
    { id: 'robots', label: 'Robot Walkers', emoji: '🤖', promptFragment: 'with spring robot walkers' },
    { id: 'low-gravity', label: 'Low Gravity', emoji: '🪶', promptFragment: 'low gravity' },
  ],
};

/**
 * Quick modifier chips for non-technical users; category chips come first.
 */
export function getGuidedIntakeChips(category?: ToyCategory): IntakeChip[] {
  const specific = category ? CATEGORY_CHIPS[category] ?? [] : CATEGORY_CHIPS.game ?? [];
  const seen = new Set<string>();
  return [...specific, ...COMMON_CHIPS].filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true)));
}
