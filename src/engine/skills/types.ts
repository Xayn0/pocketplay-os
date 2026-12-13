import type { ButtonLayout, SkillId, ToyCategory } from '../../types/os';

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
