import type { ProviderConfig, ProviderMode, SkillId, ToyCapabilities, ToyCustomization } from '../types/os';
import { SKILL_REGISTRY } from './skills';

/**
 * Result returned by any optional model provider.
 */
export interface ProviderResult {
  html: string;
  notes: string;
}

export type ProviderErrorKind = 'config' | 'auth' | 'network' | 'http' | 'empty' | 'refusal' | 'timeout';

/**
 * Thrown by provider adapters so the synthesizer can fall back to `builtin-smart`
 * and show a precise BYOK error to the user.
 */
export class ProviderError extends Error {
  readonly provider: ProviderMode;
  readonly kind: ProviderErrorKind;
  readonly status?: number;

  constructor(provider: ProviderMode, kind: ProviderErrorKind, message: string, status?: number) {
    super(`[${provider}] ${message}`);
    this.name = 'ProviderError';
    this.provider = provider;
    this.kind = kind;
    this.status = status;
  }
}

export interface ProviderRequest {
  prompt: string;
  skills: SkillId[];
  customization: ToyCustomization;
  capabilities: ToyCapabilities;
  /** Present when evolving an existing toy; the model should edit this document. */
  existingHtml?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export const DEFAULT_MODELS: Record<Exclude<ProviderMode, 'builtin-smart'>, string> = {
  ollama: 'qwen2.5-coder:7b',
  gemini: 'gemini-2.5-flash',
  claude: 'claude-opus-5-5',
  openai: 'gpt-4.1-mini',
};

const DEFAULT_ENDPOINTS: Record<Exclude<ProviderMode, 'builtin-smart'>, string> = {
  ollama: 'http://localhost:11434',
  gemini: 'https://generativelanguage.googleapis.com/v1beta',
  claude: 'https://api.anthropic.com/v1/messages',
  openai: 'https://api.openai.com/v1/chat/completions',
};

const MAX_OUTPUT_TOKENS = 16000;

export function isRemoteProvider(config?: ProviderConfig): config is ProviderConfig & { mode: Exclude<ProviderMode, 'builtin-smart'> } {
  return !!config && config.mode !== 'builtin-smart';
}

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
    '## Personalization (must be visible)',
    `- Title: ${customization.title}${customization.subtitle ? ` — ${customization.subtitle}` : ''} ${customization.icon}`,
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

function userMessage(req: ProviderRequest): string {
  if (!req.existingHtml) return 'Build the toy described above now. Output only the HTML document.';
  return [
    'Evolve the existing toy below according to the user request above. Keep everything that works, apply the change, and output the full updated HTML document only.',
    '',
    req.existingHtml,
  ].join('\n');
}

function trimSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

async function postJson(
  provider: ProviderMode,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  req: ProviderRequest,
): Promise<unknown> {
  const doFetch = req.fetchImpl ?? (typeof fetch === 'function' ? fetch.bind(globalThis) : undefined);
  if (!doFetch) throw new ProviderError(provider, 'config', 'fetch is not available in this environment');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), req.timeoutMs ?? 120_000);
  const onAbort = () => controller.abort();
  req.signal?.addEventListener('abort', onAbort);
  let res: Response;
  try {
    res = await doFetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    if (controller.signal.aborted) {
      throw new ProviderError(provider, 'timeout', req.signal?.aborted ? 'request was cancelled' : 'request timed out');
    }
    throw new ProviderError(provider, 'network', `network error: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    clearTimeout(timeout);
    req.signal?.removeEventListener('abort', onAbort);
  }
  if (!res.ok) {
    let detail = '';
    try {
      detail = (await res.text()).slice(0, 300);
    } catch {
      /* ignore unreadable error bodies */
    }
    const kind: ProviderErrorKind = res.status === 401 || res.status === 403 ? 'auth' : 'http';
    throw new ProviderError(provider, kind, `HTTP ${res.status}${detail ? `: ${detail}` : ''}`, res.status);
  }
  try {
    return await res.json();
  } catch {
    throw new ProviderError(provider, 'empty', 'response was not valid JSON');
  }
}

type Json = Record<string, unknown>;
const asObj = (v: unknown): Json => (v && typeof v === 'object' ? (v as Json) : {});
const asArr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

async function callOllama(cfg: ProviderConfig, system: string, req: ProviderRequest): Promise<string> {
  const base = trimSlash(cfg.endpoint || DEFAULT_ENDPOINTS.ollama).replace(/\/api\/(?:chat|generate)$/, '');
  const model = cfg.model || DEFAULT_MODELS.ollama;
  try {
    const data = asObj(await postJson('ollama', `${base}/api/chat`, {}, {
      model,
      stream: false,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: userMessage(req) },
      ],
    }, req));
    return String(asObj(data.message).content ?? '');
  } catch (err) {
    // Older Ollama builds only expose /api/generate.
    if (err instanceof ProviderError && err.status === 404) {
      const data = asObj(await postJson('ollama', `${base}/api/generate`, {}, {
        model,
        stream: false,
        system,
        prompt: userMessage(req),
      }, req));
      return String(data.response ?? '');
    }
    throw err;
  }
}

async function callGemini(cfg: ProviderConfig, system: string, req: ProviderRequest): Promise<string> {
  if (!cfg.apiKey) throw new ProviderError('gemini', 'config', 'an API key is required');
  const model = cfg.model || DEFAULT_MODELS.gemini;
  const base = trimSlash(cfg.endpoint || DEFAULT_ENDPOINTS.gemini);
  const data = asObj(await postJson('gemini', `${base}/models/${encodeURIComponent(model)}:generateContent`, {
    'x-goog-api-key': cfg.apiKey,
  }, {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: userMessage(req) }] }],
    generationConfig: { maxOutputTokens: MAX_OUTPUT_TOKENS },
  }, req));
  const candidate = asObj(asArr(data.candidates)[0]);
  if (candidate.finishReason === 'SAFETY') throw new ProviderError('gemini', 'refusal', 'the model declined this request');
  return asArr(asObj(candidate.content).parts).map((p) => String(asObj(p).text ?? '')).join('');
}

async function callClaude(cfg: ProviderConfig, system: string, req: ProviderRequest): Promise<string> {
  if (!cfg.apiKey) throw new ProviderError('claude', 'config', 'an API key is required');
  const data = asObj(await postJson('claude', cfg.endpoint || DEFAULT_ENDPOINTS.claude, {
    'x-api-key': cfg.apiKey,
    'anthropic-version': '2023-06-01',
    // Required for direct calls from the PocketPlay browser shell (BYOK).
    'anthropic-dangerous-direct-browser-access': 'true',
  }, {
    model: cfg.model || DEFAULT_MODELS.claude,
    max_tokens: MAX_OUTPUT_TOKENS,
    system,
    messages: [{ role: 'user', content: userMessage(req) }],
  }, req));
  if (data.stop_reason === 'refusal') throw new ProviderError('claude', 'refusal', 'the model declined this request');
  return asArr(data.content)
    .map(asObj)
    .filter((b) => b.type === 'text')
    .map((b) => String(b.text ?? ''))
    .join('');
}

async function callOpenAI(cfg: ProviderConfig, system: string, req: ProviderRequest): Promise<string> {
  if (!cfg.apiKey) throw new ProviderError('openai', 'config', 'an API key is required');
  const data = asObj(await postJson('openai', cfg.endpoint || DEFAULT_ENDPOINTS.openai, {
    authorization: `Bearer ${cfg.apiKey}`,
  }, {
    model: cfg.model || DEFAULT_MODELS.openai,
    max_tokens: MAX_OUTPUT_TOKENS,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: userMessage(req) },
    ],
  }, req));
  const message = asObj(asObj(asArr(data.choices)[0]).message);
  if (message.refusal) throw new ProviderError('openai', 'refusal', String(message.refusal));
  return String(message.content ?? '');
}

/**
 * Generates toy HTML with an optional local or BYOK model. Throws a
 * `ProviderError` on any failure so the caller can fall back to `builtin-smart`.
 */
export async function generateWithProvider(config: ProviderConfig, req: ProviderRequest): Promise<ProviderResult> {
  if (!isRemoteProvider(config)) {
    throw new ProviderError(config.mode, 'config', 'builtin-smart does not use a remote provider');
  }
  const system = buildSkillSystemPrompt(req.prompt, req.skills, req.customization, req.capabilities);
  let raw: string;
  switch (config.mode) {
    case 'ollama': raw = await callOllama(config, system, req); break;
    case 'gemini': raw = await callGemini(config, system, req); break;
    case 'claude': raw = await callClaude(config, system, req); break;
    case 'openai': raw = await callOpenAI(config, system, req); break;
    default: throw new ProviderError(config.mode, 'config', 'unknown provider');
  }
  const html = extractHtmlFromModelOutput(raw);
  if (!html || !/<html[\s>]|<!doctype html/i.test(html)) {
    throw new ProviderError(config.mode, 'empty', 'the model did not return an HTML document');
  }
  const model = config.model || DEFAULT_MODELS[config.mode];
  return { html, notes: `Generated by ${config.mode} (${model}) with ${req.skills.length} curated skills.` };
}
