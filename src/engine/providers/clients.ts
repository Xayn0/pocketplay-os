import type { ProviderConfig } from '../../types/os';
import { ProviderError, type ProviderRequest } from './types';
import { DEFAULT_ENDPOINTS, DEFAULT_MODELS, MAX_OUTPUT_TOKENS, POLLINATIONS_TIMEOUT_MS } from './config';
import { userMessage } from './prompts';
import { asArr, asObj, postJson, trimSlash } from './http';

/** One function per provider API (OpenAI-compatible, Gemini, Claude, Ollama, Pollinations). */

export async function callOllama(cfg: ProviderConfig, system: string, req: ProviderRequest): Promise<string> {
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

export async function callGemini(cfg: ProviderConfig, system: string, req: ProviderRequest): Promise<string> {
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

export async function callClaude(cfg: ProviderConfig, system: string, req: ProviderRequest): Promise<string> {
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

export async function callPollinations(cfg: ProviderConfig, system: string, req: ProviderRequest): Promise<string> {
  const effectiveReq: ProviderRequest = {
    ...req,
    timeoutMs: req.timeoutMs ?? POLLINATIONS_TIMEOUT_MS,
  };
  let rawData: unknown;
  try {
    rawData = await postJson('pollinations', cfg.endpoint || DEFAULT_ENDPOINTS.pollinations, {}, {
      model: cfg.model || DEFAULT_MODELS.pollinations,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: req.existingHtml ? userMessage(effectiveReq) : `Build "${req.prompt}" now as one tiny complete HTML5 app ending in </html>.` },
      ],
    }, effectiveReq);
  } catch (err) {
    if (err instanceof ProviderError && err.status === 402) {
      const waitMatch = /Retry after\s+(\d+s)/i.exec(err.message);
      const retryHint = waitMatch ? `Retry after ${waitMatch[1]}, or ` : '';
      throw new ProviderError(
        'pollinations',
        'http',
        `Pollinations cooldown (1 reply every 45s per IP). ${retryHint}switch to Puter or paste a free Gemini / OpenRouter key.`,
        402,
      );
    }
    throw err;
  }
  const data = asObj(rawData);
  const choice = asObj(asArr(data.choices)[0]);
  const message = asObj(choice.message);
  if (message.refusal) throw new ProviderError('pollinations', 'refusal', String(message.refusal));
  const content = String(message.content ?? '');
  if (choice.finish_reason === 'length' && !/<\/html>/i.test(content)) {
    throw new ProviderError(
      'pollinations',
      'empty',
      'Pollinations hit its 1,500-token anonymous cap before closing </html>. Try a shorter prompt, retry in 45s, or switch to Puter / Gemini / OpenRouter for larger apps.',
    );
  }
  return content;
}

export async function callOpenRouter(cfg: ProviderConfig, system: string, req: ProviderRequest): Promise<string> {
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

export async function callOpenAI(cfg: ProviderConfig, system: string, req: ProviderRequest): Promise<string> {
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
