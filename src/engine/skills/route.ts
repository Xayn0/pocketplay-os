import type { SkillId, ToyCategory } from '../../types/os';
import type { ArcadeMechanic, ExtractedTraits, RouteResult, ToyArchetype } from './types';
import {
  CATEGORY_TO_ARCHETYPE,
  archetypeToCategory,
  detectArtSubject,
  detectAudioSubject,
  detectButtonLayout,
  detectConverterSubject,
  detectCreatorName,
  detectExplicitTitle,
  detectGravityMultiplier,
  detectMechanics,
  detectModes,
  detectPalette,
  detectPhysicsSubject,
  detectPuzzleSubject,
  detectSpeedMultiplier,
  detectStudyTopic,
  detectTimerSubject,
  primaryOf,
  scoreArchetypes,
} from './detect';
import { suggestTitleAndIcon } from './naming';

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
