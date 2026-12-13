import type { ProviderConfig } from '../../types/os';
import { ProviderError, type ProviderRequest, type PuterLike } from './types';
import { DEFAULT_MODELS, PUTER_CHAT_TIMEOUT_MS, PUTER_SDK_TIMEOUT_MS, PUTER_SDK_URL } from './config';
import { userMessage } from './prompts';
import { asObj } from './http';

/** Puter.js client: loads the SDK on demand and normalizes its reply shapes. */

let puterLoadPromise: Promise<PuterLike> | null = null;

async function loadPuterSdk(timeoutMs = PUTER_SDK_TIMEOUT_MS): Promise<PuterLike> {
  const g = globalThis as { puter?: PuterLike };
  if (g.puter?.ai && typeof g.puter.ai.chat === 'function') {
    return g.puter;
  }
  if (typeof document === 'undefined' || !document.head) {
    throw new ProviderError('puter', 'config', 'Puter requires a browser environment');
  }
  if (!puterLoadPromise) {
    puterLoadPromise = new Promise<PuterLike>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>(`script[src="${PUTER_SDK_URL}"]`);
      const timer = setTimeout(() => {
        puterLoadPromise = null;
        reject(new ProviderError('puter', 'timeout', 'Timed out loading Puter AI SDK'));
      }, timeoutMs);
      const onReady = () => {
        clearTimeout(timer);
        if (g.puter?.ai && typeof g.puter.ai.chat === 'function') {
          resolve(g.puter);
        } else {
          puterLoadPromise = null;
          reject(new ProviderError('puter', 'network', 'Puter SDK loaded without AI client'));
        }
      };
      const onErr = () => {
        clearTimeout(timer);
        puterLoadPromise = null;
        reject(new ProviderError('puter', 'network', 'Failed to load Puter AI SDK (check internet or blocker)'));
      };
      if (existing) {
        if (g.puter?.ai && typeof g.puter.ai.chat === 'function') {
          onReady();
          return;
        }
        existing.addEventListener('load', onReady, { once: true });
        existing.addEventListener('error', onErr, { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = PUTER_SDK_URL;
      script.async = true;
      script.addEventListener('load', onReady, { once: true });
      script.addEventListener('error', onErr, { once: true });
      document.head.appendChild(script);
    });
  }
  return puterLoadPromise;
}

function normalizePuterOutput(res: unknown): string {
  if (typeof res === 'string') return res;
  const obj = asObj(res);
  const message = asObj(obj.message);
  const rawContent = message.content ?? obj.text ?? obj.content;
  if (typeof rawContent === 'string') return rawContent;
  if (Array.isArray(rawContent)) {
    return rawContent
      .map((part) => {
        if (typeof part === 'string') return part;
        const p = asObj(part);
        return typeof p.text === 'string' ? p.text : '';
      })
      .join('');
  }
  return '';
}

export async function callPuter(cfg: ProviderConfig, system: string, req: ProviderRequest): Promise<string> {
  if (req.signal?.aborted) throw new ProviderError('puter', 'timeout', 'request was cancelled');
  const puter = req.puterImpl ?? (await loadPuterSdk());
  if (!puter?.ai || typeof puter.ai.chat !== 'function') {
    throw new ProviderError('puter', 'config', 'Puter AI chat API unavailable');
  }
  const model = cfg.model || DEFAULT_MODELS.puter;
  const messages = [
    { role: 'system', content: system },
    { role: 'user', content: userMessage(req) },
  ];
  const timeoutMs = req.timeoutMs ?? PUTER_CHAT_TIMEOUT_MS;
  const chatPromise = Promise.resolve().then(() => puter.ai!.chat(messages, { model, stream: false }));

  let timer: ReturnType<typeof setTimeout> | undefined;
  let onAbort: (() => void) | undefined;
  try {
    const result = await Promise.race([
      chatPromise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new ProviderError('puter', 'timeout', 'Puter request timed out')),
          timeoutMs,
        );
        if (req.signal) {
          onAbort = () => reject(new ProviderError('puter', 'timeout', 'request was cancelled'));
          req.signal.addEventListener('abort', onAbort, { once: true });
        }
      }),
    ]);
    const text = normalizePuterOutput(result);
    if (!text.trim()) {
      throw new ProviderError('puter', 'empty', 'Puter returned an empty response');
    }
    return text;
  } catch (err) {
    if (err instanceof ProviderError) throw err;
    const msg = err instanceof Error ? err.message : typeof err === 'object' && err !== null && 'error' in err
      ? String((err as { error?: { message?: unknown } }).error?.message ?? JSON.stringify(err))
      : String(err);
    throw new ProviderError('puter', 'network', msg || 'Puter request failed');
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    if (onAbort && req.signal) req.signal.removeEventListener('abort', onAbort);
  }
}
