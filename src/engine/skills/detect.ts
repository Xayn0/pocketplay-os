import type { ButtonLayout, ToyCategory } from '../../types/os';
import type {
  ArcadeMechanic,
  ArtSubject,
  AudioSubject,
  ConverterSubject,
  PhysicsSubject,
  PuzzleSubject,
  TimerSubject,
  ToyArchetype,
} from './types';

/** Keyword tables and the regex detectors that turn a lowercase prompt into individual traits. */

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

export function primaryOf(mechanics: ArcadeMechanic[]): ArcadeMechanic | undefined {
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

export function scoreArchetypes(lower: string, mechanics: ArcadeMechanic[]): Record<ToyArchetype, number> {
  const scores = { arcade: 0, puzzle: 0, physics: 0, music: 0, art: 0, timer: 0, converter: 0, study: 0 } as Record<ToyArchetype, number>;
  for (const key of Object.keys(ARCHETYPE_SIGNALS) as ToyArchetype[]) {
    for (const [re, w] of ARCHETYPE_SIGNALS[key]) if (re.test(lower)) scores[key] += w;
  }
  const primaries = mechanics.filter((m) => PRIMARY_MECHANICS.includes(m)).length;
  scores.arcade += primaries * 5;
  if (mechanics.includes('gravity-flip')) scores.arcade += 3;
  return scores;
}

export const CATEGORY_TO_ARCHETYPE: Record<ToyCategory, ToyArchetype> = {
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
