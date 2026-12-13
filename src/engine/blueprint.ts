import type { SkillId, ToyCapabilities, ToyCustomization } from '../types/os';
import { preset, resolvePalette, DEFAULT_PALETTE } from './palette';
import {
  SKILL_REGISTRY,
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
import { capitalize, clamp, round2, stripUndefined } from './util';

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

export const MECHANIC_LABEL: Record<ArcadeMechanic, string> = {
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

export function buildCustomization(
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

export function capabilitiesFor(skills: SkillId[]): ToyCapabilities {
  const caps: ToyCapabilities = { storage: false, audio: false, haptics: false, canvas: false, motion: false };
  for (const id of skills) {
    const d = SKILL_REGISTRY[id].defaultCapabilities;
    for (const k of Object.keys(d) as Array<keyof ToyCapabilities>) caps[k] = caps[k] || !!d[k];
  }
  return caps;
}

export function skillsForBlueprint(bp: ToyBlueprint, prior: SkillId[] = []): SkillId[] {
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

/** Reads the blueprint embedded by `renderToyHtml` as `<meta name="pp-blueprint">`. */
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
