import type { ProviderConfig } from '../../types/os';
import { resolveEffectiveProviderConfig } from '../../config/envKeys';
import { ProviderError, type ProviderRequest, type ProviderResult } from './types';
import { DEFAULT_MODELS, PROVIDER_DISPLAY_NAMES, isRemoteProvider } from './config';
import { buildCompactPollinationsPrompt, buildSkillSystemPrompt, extractHtmlFromModelOutput } from './prompts';
import { callClaude, callGemini, callOllama, callOpenAI, callOpenRouter, callPollinations } from './clients';
import { callPuter } from './puter';

export * from './types';
export {
  DEFAULT_MODELS,
  MODEL_PRESETS,
  PROVIDER_DISPLAY_NAMES,
  POLLINATIONS_TIMEOUT_MS,
  isRemoteProvider,
  type ModelPreset,
} from './config';
export { buildSkillSystemPrompt, buildCompactPollinationsPrompt, extractHtmlFromModelOutput } from './prompts';

/**
 * Generates toy HTML with an optional local, keyless open, or BYOK model. Throws a
 * `ProviderError` on any failure so the caller can fall back to `builtin-smart`.
 */
export async function generateWithProvider(config: ProviderConfig, req: ProviderRequest): Promise<ProviderResult> {
  const effective = resolveEffectiveProviderConfig(config);
  if (!isRemoteProvider(effective)) {
    throw new ProviderError(effective.mode, 'config', 'builtin-smart does not use a remote provider');
  }
  const system = effective.mode === 'pollinations'
    ? buildCompactPollinationsPrompt(req.prompt, req.customization)
    : buildSkillSystemPrompt(req.prompt, req.skills, req.customization, req.capabilities);
  let raw: string;
  switch (effective.mode) {
    case 'pollinations': raw = await callPollinations(effective, system, req); break;
    case 'puter': raw = await callPuter(effective, system, req); break;
    case 'openrouter': raw = await callOpenRouter(effective, system, req); break;
    case 'ollama': raw = await callOllama(effective, system, req); break;
    case 'gemini': raw = await callGemini(effective, system, req); break;
    case 'claude': raw = await callClaude(effective, system, req); break;
    case 'openai': raw = await callOpenAI(effective, system, req); break;
    default: throw new ProviderError(effective.mode, 'config', 'unknown provider');
  }
  const html = extractHtmlFromModelOutput(raw);
  if (!html || !/<html[\s>]|<!doctype html/i.test(html)) {
    throw new ProviderError(effective.mode, 'empty', 'the model did not return an HTML document');
  }
  const model = effective.model || DEFAULT_MODELS[effective.mode];
  const label = PROVIDER_DISPLAY_NAMES[effective.mode];
  return { html, notes: `Built with ${label} (${model}) using ${req.skills.length} curated skills.` };
}
