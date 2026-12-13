import type { SkillId, ToyCapabilities, ToyCustomization } from '../../types/os';
import { SKILL_REGISTRY } from '../skills';
import { type ProviderRequest } from './types';

/** System prompts sent to models, and extraction of the HTML document from their replies. */

/**
 * Builds the system prompt every optional model receives: the PocketPlay
 * bridge contract, hard sandbox constraints, curated skill guidelines and the
 * user's personalization.
 */
export function buildSkillSystemPrompt(
  prompt: string,
  skills: SkillId[],
  customization: ToyCustomization,
  capabilities: ToyCapabilities,
): string {
  const skillBlocks = skills
    .map((id) => SKILL_REGISTRY[id])
    .filter(Boolean)
    .map((s) => `### ${s.name} — ${s.tagline}\n${s.guidelines.map((g) => `- ${g}`).join('\n')}`)
    .join('\n\n');
  const p = customization.palette;
  const caps = (Object.keys(capabilities) as Array<keyof ToyCapabilities>)
    .map((k) => `${k}: ${capabilities[k] ? 'allowed' : 'not needed'}`)
    .join(', ');
  return [
    'You are the PocketPlay OS toy synthesizer. You write one complete, playable, self-contained HTML5 mini-app for a phone screen.',
    '',
    '## Output format',
    'Reply with ONLY the HTML document, starting with <!DOCTYPE html> and ending with </html>. No markdown fences, no commentary.',
    '',
    '## Runtime: the PocketPlay bridge',
    'The toy runs in a sandboxed iframe. The host injects window.PocketPlay with:',
    '- PocketPlay.storage.get(key) -> Promise<unknown>; .set(key, value) -> Promise<void>; .remove(key) -> Promise<void>; .keys() -> Promise<string[]>',
    "- PocketPlay.haptics.impact(style?: 'light' | 'medium' | 'heavy')",
    '- PocketPlay.toast(message)',
    '- PocketPlay.theme.get() -> { primary, secondary, bg, surface, text, mode }',
    '- PocketPlay.layout.get() -> { buttonLayout, creatorName?, customModes }',
    '- PocketPlay.reportError(err)',
    'If window.PocketPlay is missing, fall back to an in-memory Map for storage and no-op haptics.',
    '',
    '## Hard constraints (violations are rejected)',
    '- Never use localStorage, sessionStorage, document.cookie, indexedDB, eval(, new Function(, window.top, window.parent.',
    '- No external resources: no <script src="http...">, CDNs, web fonts, images or audio URLs. Synthesize audio with WebAudio and draw with Canvas/SVG/CSS.',
    '- Include a mobile viewport meta tag, use touch-action: manipulation (none on canvases), 44px+ touch targets.',
    '- Wrap startup in try/catch and forward window error / unhandledrejection events to PocketPlay.reportError.',
    '',
    '## Styling & Personalization (must be visible)',
    `- Include <title>${customization.title}</title> cleanly inside <head>.`,
    '- Default to a clean, modern dark SaaS aesthetic (matte obsidian surfaces, crisp 1px hairline borders, clear typography, generous spacing, restrained coral/indigo accents) unless the user requested specific colors.',
    `- Palette "${p.name}" (${p.mode}): set CSS variables --pp-primary:${p.primary}; --pp-secondary:${p.secondary}; --pp-bg:${p.bg}; --pp-surface:${p.surface}; --pp-text:${p.text}`,
    `- Control bar placement: "${customization.buttonLayout}" (wrap the app in an element with class "layout-${customization.buttonLayout}")`,
    customization.creatorName ? `- Show a badge reading "Made for ${customization.creatorName}"` : '- No creator badge.',
    customization.customModes.length
      ? `- Mode switcher pills: Classic, ${customization.customModes.join(', ')}. Each pill must live-change speed, gravity, difficulty or visuals.`
      : '- Offer a single Classic mode.',
    `- Capabilities: ${caps}`,
    '',
    '## Curated skills',
    skillBlocks,
    '',
    '## User request',
    prompt,
  ].join('\n');
}

/**
 * Compact system prompt tailored for Pollinations anonymous endpoint, which enforces a
 * 1,500-token output cap and truncates verbose documents before `</html>`.
 */
export function buildCompactPollinationsPrompt(
  prompt: string,
  customization: ToyCustomization,
): string {
  const p = customization.palette;
  const parts = [
    'PocketPlay OS mobile HTML5 mini-app builder.',
    'HARD LIMIT: keep ENTIRE reply under 2800 characters (~900 tokens) so it ALWAYS finishes with </html>.',
    'Single-line CSS, clean dark SaaS UI, concise short JS names, zero comments, zero blank lines, no markdown fences, no external URLs, no eval().',
    `Include <title>${customization.title}</title>, mobile viewport meta, touch-action:manipulation, CSS vars --pp-primary:${p.primary};--pp-secondary:${p.secondary};--pp-bg:${p.bg};--pp-surface:${p.surface};--pp-text:${p.text}, layout-${customization.buttonLayout}.`,
  ];
  if (customization.creatorName) parts.push(`Include tiny badge: Made for ${customization.creatorName}.`);
  if (customization.customModes.length) parts.push(`Modes: Classic, ${customization.customModes.join(', ')}.`);
  parts.push('Reply ONLY with <!DOCTYPE html><html>...</html>.');
  parts.push(`Request: ${prompt}`);
  return parts.join(' ');
}

/**
 * Pulls the HTML document out of a model reply that may include fences or prose.
 */
export function extractHtmlFromModelOutput(text: string): string {
  let body = text.trim();
  const fence = /```(?:html|HTML)?\s*\n([\s\S]*?)```/.exec(body);
  if (fence) body = fence[1].trim();
  const start = body.search(/<!doctype html|<html[\s>]/i);
  if (start > 0) body = body.slice(start);
  const end = body.toLowerCase().lastIndexOf('</html>');
  if (end >= 0) body = body.slice(0, end + '</html>'.length);
  return body.trim();
}

export function userMessage(req: ProviderRequest): string {
  if (req.repairFeedback) {
    return [
      'Your previous HTML output failed PocketPlay sandbox verification with these exact error(s):',
      ...req.repairFeedback.errors.map((e) => `- ${e}`),
      '',
      'Fix ONLY those violations while keeping the full interactive toy intact. Never use localStorage, sessionStorage, eval, new Function, window.top, window.parent, document.cookie, or external <script src> tags. Output ONLY the repaired complete HTML document starting with <!DOCTYPE html> and ending with </html>.',
      '',
      req.repairFeedback.previousHtml,
    ].join('\n');
  }
  if (!req.existingHtml) return 'Build the toy described above now. Output only the HTML document.';
  return [
    'Evolve the existing toy below according to the user request above. Keep everything that works, apply the change, and output the full updated HTML document only.',
    '',
    req.existingHtml,
  ].join('\n');
}
