import type { ProviderConfig, ProviderMode } from '../types/os';

export type EnvByokMode = 'openrouter' | 'gemini' | 'claude' | 'openai';

export interface EnvProviderDescriptor {
  mode: EnvByokMode;
  envVar: string;
  defaultModel: string;
}

export const ENV_PROVIDER_DESCRIPTORS: readonly EnvProviderDescriptor[] = [
  { mode: 'openrouter', envVar: 'VITE_OPENROUTER_API_KEY', defaultModel: 'qwen/qwen3-coder:free' },
  { mode: 'gemini', envVar: 'VITE_GEMINI_API_KEY', defaultModel: 'gemini-2.5-flash' },
  { mode: 'claude', envVar: 'VITE_ANTHROPIC_API_KEY', defaultModel: 'claude-sonnet-4-5' },
  { mode: 'openai', envVar: 'VITE_OPENAI_API_KEY', defaultModel: 'gpt-4.1-mini' },
];

type EnvRecord = Record<string, string | boolean | undefined>;

function readImportMetaEnv(): EnvRecord {
  try {
    return ((import.meta as { env?: EnvRecord }).env ?? {}) as EnvRecord;
  } catch {
    return {};
  }
}

function readCleanKey(env: EnvRecord, key: string): string | undefined {
  const value = env[key];
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Reads any optional local `.env.local` API keys exposed via Vite `VITE_*` env vars.
 */
export function getEnvProviderKeys(env: EnvRecord = readImportMetaEnv()): Partial<Record<EnvByokMode, string>> {
  const keys: Partial<Record<EnvByokMode, string>> = {};
  for (const desc of ENV_PROVIDER_DESCRIPTORS) {
    const val = readCleanKey(env, desc.envVar);
    if (val) keys[desc.mode] = val;
  }
  return keys;
}

/**
 * Returns the optional `.env.local` API key for a given provider mode, if present.
 */
export function getEnvApiKeyForMode(mode: ProviderMode, env: EnvRecord = readImportMetaEnv()): string | undefined {
  const desc = ENV_PROVIDER_DESCRIPTORS.find((d) => d.mode === mode);
  if (!desc) return undefined;
  return readCleanKey(env, desc.envVar);
}

/**
 * True when a non-empty local `.env.local` key exists for the given provider mode.
 */
export function hasEnvApiKeyForMode(mode: ProviderMode, env: EnvRecord = readImportMetaEnv()): boolean {
  return Boolean(getEnvApiKeyForMode(mode, env));
}

/**
 * Returns the highest-priority provider configured via `.env.local`, or null if none are set.
 */
export function getPreferredEnvProviderConfig(env: EnvRecord = readImportMetaEnv()): ProviderConfig | null {
  for (const desc of ENV_PROVIDER_DESCRIPTORS) {
    const apiKey = readCleanKey(env, desc.envVar);
    if (apiKey) {
      return {
        mode: desc.mode,
        apiKey,
        model: desc.defaultModel,
      };
    }
  }
  return null;
}

/**
 * Resolves the effective provider config by merging optional `.env.local` keys
 * whenever the user has not explicitly supplied an API key in Settings.
 */
export function resolveEffectiveProviderConfig(
  stored: ProviderConfig,
  env: EnvRecord = readImportMetaEnv(),
): ProviderConfig {
  const effective: ProviderConfig = { ...stored };
  const hasStoredKey = typeof stored.apiKey === 'string' && stored.apiKey.trim().length > 0;
  if (hasStoredKey) return effective;

  const desc = ENV_PROVIDER_DESCRIPTORS.find((d) => d.mode === stored.mode);
  if (desc) {
    const envKey = readCleanKey(env, desc.envVar);
    if (envKey) {
      effective.apiKey = envKey;
      if (!effective.model?.trim()) {
        effective.model = desc.defaultModel;
      }
    }
  }
  return effective;
}
