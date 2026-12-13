/**
 * Public entry point of the toy synthesizer. The implementation is split by
 * responsibility:
 *
 *  - skills.ts          keyword/regex intake: prompt -> traits -> archetype + skills
 *  - blueprint.ts       traits -> deterministic ToyBlueprint + customization
 *  - archetypes/        per-archetype stage markup, controls, CSS and engine choice
 *  - render/            the shared document shell and icons (renderToyHtml)
 *  - verifyToy.ts       static safety gate for built-in and model-written HTML
 *  - aiHtml.ts          helpers for model-written documents
 *  - pipeline.ts        synthesizeToy: route -> (optional LLM) -> render -> verify
 *  - evolve.ts          evolveToy: plain-English change request -> new version
 */
export { readBlueprint, blueprintFromTraits, describeBlueprint, type ToyBlueprint } from './blueprint';
export { resolvePalette } from './palette';
export { renderToyHtml } from './render/document';
export { verifyToyHtml } from './verifyToy';
export {
  isAiGeneratedHtml,
  extractTitleFromHtml,
  patchCustomAppHtml,
  describeHtmlOrigin,
  HTML_ORIGIN_LABEL,
  type HtmlOrigin,
} from './aiHtml';
export { synthesizeToy, type SynthesizeRequest } from './pipeline';
export { evolveToy, planEvolution, type EvolveOptions } from './evolve';
