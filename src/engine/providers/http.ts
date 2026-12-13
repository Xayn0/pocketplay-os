import type { ProviderMode } from '../../types/os';
import { ProviderError, type ProviderErrorKind, type ProviderRequest } from './types';

/** Minimal JSON-over-fetch helper with timeouts, abort support and typed errors. */

export function trimSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

export async function postJson(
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
export const asObj = (v: unknown): Json => (v && typeof v === 'object' ? (v as Json) : {});
export const asArr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
