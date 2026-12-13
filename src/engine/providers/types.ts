import type { ProviderMode, SkillId, ToyCapabilities, ToyCustomization } from '../../types/os';

/** Shared request/result/error types for the optional model providers. */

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

export interface PuterLike {
  ai?: {
    chat: (
      prompt: string | Array<{ role: string; content: string }>,
      options?: { model?: string; stream?: boolean },
    ) => Promise<unknown>;
  };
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
  puterImpl?: PuterLike;
}
