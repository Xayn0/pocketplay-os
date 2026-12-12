export {
  SKILL_REGISTRY,
  routeSkills,
  extractTraits,
  getGuidedIntakeChips,
  archetypeToCategory,
  type ArcadeMechanic,
  type ArtSubject,
  type AudioSubject,
  type ConverterSubject,
  type ExtractedTraits,
  type IntakeChip,
  type PhysicsSubject,
  type RouteResult,
  type TimerSubject,
  type ToyArchetype,
} from './skills';

export {
  synthesizeToy,
  evolveToy,
  planEvolution,
  renderToyHtml,
  verifyToyHtml,
  readBlueprint,
  resolvePalette,
  blueprintFromTraits,
  type EvolveOptions,
  type SynthesizeRequest,
  type ToyBlueprint,
} from './synthesizer';

export {
  buildSkillSystemPrompt,
  generateWithProvider,
  extractHtmlFromModelOutput,
  isRemoteProvider,
  ProviderError,
  DEFAULT_MODELS,
  type ProviderErrorKind,
  type ProviderRequest,
  type ProviderResult,
} from './providers';
