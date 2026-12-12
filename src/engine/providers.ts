import type { ProviderConfig, ProviderMode, SkillId, ToyCapabilities, ToyCustomization } from '../types/os';
import { resolveEffectiveProviderConfig } from '../config/envKeys';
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

export interface ProviderRepairFeedback {
  previousHtml: string;
  errors: string[];
}

export interface ProviderRequest {
  prompt: string;
  skills: SkillId[];
  customization: ToyCustomization;
  capabilities: ToyCapabilities;
  /** Present when evolving an existing toy; the model should edit this document. */
  existingHtml?: string;
  /** Present on a self-repair retry after the first model output failed verification. */
  repairFeedback?: ProviderRepairFeedback;
  signal?: AbortSignal;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export const DEFAULT_MODELS: Record<Exclude<ProviderMode, 'builtin-smart'>, string> = {
  pollinations: 'openai',
  openrouter: 'qwen/qwen3-coder:free',
  gemini: 'gemini-2.5-flash',
  claude: 'claude-sonnet-4-5',
  openai: 'gpt-4.1-mini',
  ollama: 'qwen2.5-coder:7b',
};

export interface ModelPreset {
  id: string;
  label: string;
}

export const MODEL_PRESETS: Record<Exclude<ProviderMode, 'builtin-smart'>, readonly ModelPreset[]> = {
  pollinations: [
    { id: 'openai', label: 'OpenAI (Free)' },
    { id: 'openai-fast', label: 'OpenAI Fast (Free)' },
    { id: 'qwen-coder', label: 'Qwen Coder (Free)' },
    { id: 'mistral', label: 'Mistral (Free)' },
  ],
  openrouter: [
    { id: 'qwen/qwen3-coder:free', label: 'Qwen3 Coder (Free)' },
    { id: 'meta-llama/llama-3.3-70b-instruct:free', label: 'Llama 3.3 70B (Free)' },
    { id: 'deepseek/deepseek-r1:free', label: 'DeepSeek R1 (Free)' },
    { id: 'anthropic/claude-sonnet-4.5', label: 'Claude Sonnet 4.5' },
    { id: 'google/gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
  ],
  gemini: [
    { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Free Tier)' },
    { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
  ],
  claude: [
    { id: 'claude-sonnet-4-5', label: 'Claude Sonnet 4.5' },
    { id: 'claude-opus-4-5', label: 'Claude Opus 4.5' },
  ],
  openai: [
    { id: 'gpt-4.1-mini', label: 'GPT-4.1 Mini' },
    { id: 'gpt-4.1', label: 'GPT-4.1' },
  ],
  ollama: [
    { id: 'qwen2.5-coder:7b', label: 'Qwen 2.5 Coder 7B' },
    { id: 'llama3.2', label: 'Llama 3.2' },
  ],
};

export const PROVIDER_DISPLAY_NAMES: Record<ProviderMode, string> = {
  pollinations: 'Free Open AI (Pollinations)',
  openrouter: 'OpenRouter',
  gemini: 'Google Gemini',
  claude: 'Anthropic Claude',
  openai: 'OpenAI',
  ollama: 'Local Ollama',
  'builtin-smart': 'Built-In Smart Synthesizer',
};

const DEFAULT_ENDPOINTS: Record<Exclude<ProviderMode, 'builtin-smart'>, string> = {
  pollinations: 'https://text.pollinations.ai/openai',
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
  gemini: 'https://generativelanguage.googleapis.com/v1beta',
  claude: 'https://api.anthropic.com/v1/messages',
  openai: 'https://api.openai.com/v1/chat/completions',
  ollama: 'http://localhost:11434',
};

export const POLLINATIONS_TIMEOUT_MS = 30_000;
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

async function callPollinations(cfg: ProviderConfig, system: string, req: ProviderRequest): Promise<string> {
  const effectiveReq: ProviderRequest = {
    ...req,
    timeoutMs: req.timeoutMs ?? POLLINATIONS_TIMEOUT_MS,
  };
  const data = asObj(await postJson('pollinations', cfg.endpoint || DEFAULT_ENDPOINTS.pollinations, {}, {
    model: cfg.model || DEFAULT_MODELS.pollinations,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: userMessage(effectiveReq) },
    ],
  }, effectiveReq));
  const message = asObj(asObj(asArr(data.choices)[0]).message);
  if (message.refusal) throw new ProviderError('pollinations', 'refusal', String(message.refusal));
  return String(message.content ?? '');
}

async function callOpenRouter(cfg: ProviderConfig, system: string, req: ProviderRequest): Promise<string> {
  if (!cfg.apiKey) throw new ProviderError('openrouter', 'config', 'an API key is required');
  const referer =
    typeof location !== 'undefined' && location.origin && location.origin !== 'null'
      ? location.origin
      : 'https://xayn0.github.io/pocketplay-os/';
  const data = asObj(await postJson('openrouter', cfg.endpoint || DEFAULT_ENDPOINTS.openrouter, {
    Authorization: `Bearer ${cfg.apiKey}`,
    'HTTP-Referer': referer,
    'X-Title': 'PocketPlay OS',
  }, {
    model: cfg.model || DEFAULT_MODELS.openrouter,
    max_tokens: MAX_OUTPUT_TOKENS,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: userMessage(req) },
    ],
  }, req));
  const message = asObj(asObj(asArr(data.choices)[0]).message);
  if (message.refusal) throw new ProviderError('openrouter', 'refusal', String(message.refusal));
  return String(message.content ?? '');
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
 * Generates toy HTML with an optional local, keyless open, or BYOK model. Throws a
 * `ProviderError` on any failure so the caller can fall back to `builtin-smart`.
 */
export async function generateWithProvider(config: ProviderConfig, req: ProviderRequest): Promise<ProviderResult> {
  const effective = resolveEffectiveProviderConfig(config);
  if (!isRemoteProvider(effective)) {
    throw new ProviderError(effective.mode, 'config', 'builtin-smart does not use a remote provider');
  }
  const system = buildSkillSystemPrompt(req.prompt, req.skills, req.customization, req.capabilities);
  let raw: string;
  switch (effective.mode) {
    case 'pollinations': raw = await callPollinations(effective, system, req); break;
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
