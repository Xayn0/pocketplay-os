import type {
  ArcadeMechanic,
  ArtSubject,
  AudioSubject,
  ConverterSubject,
  ExtractedTraits,
  PhysicsSubject,
  PuzzleSubject,
  TimerSubject,
  ToyArchetype,
} from './types';
import {
  detectArtSubject,
  detectAudioSubject,
  detectConverterSubject,
  detectPhysicsSubject,
  detectPuzzleSubject,
  detectTimerSubject,
  primaryOf,
} from './detect';

/** Title and icon suggestions derived from the prompt. */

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

export function suggestTitleAndIcon(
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
