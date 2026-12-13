/**
 * Skill routing: the deterministic, keyword-based intake of the synthesizer.
 * A prompt is lowercased and matched against weighted regex tables to pick an
 * archetype, arcade mechanics, a subject, palette/layout hints, modes, title
 * and icon; the archetype then selects a fixed set of curated skills. No
 * model is involved.
 */
export * from './types';
export { SKILL_REGISTRY } from './registry';
export {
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
} from './detect';
export { deriveTitleFromPrompt, inferIconFromPrompt } from './naming';
export { extractTraits, routeSkills } from './route';
export { getGuidedIntakeChips, type IntakeChip } from './intake';
