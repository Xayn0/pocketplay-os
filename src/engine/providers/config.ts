import type { ProviderConfig, ProviderMode } from '../../types/os';

/** Provider defaults: models, presets, display names and endpoints. */

export const DEFAULT_MODELS: Record<Exclude<ProviderMode, 'builtin-smart'>, string> = {
  pollinations: 'openai',
  puter: 'gpt-4o-mini',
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
    { id: 'openai', label: 'GPT-6 Luna (Free)' },
    { id: 'openai-fast', label: 'GPT-6 Luna Fast (Free)' },
  ],
  puter: [
    { id: 'gpt-4o-mini', label: 'GPT-4o Mini (Free)' },
    { id: 'claude-sonnet-4', label: 'Claude Sonnet 4 (Free)' },
    { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Free)' },
    { id: 'deepseek-chat', label: 'DeepSeek Chat (Free)' },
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
  pollinations: 'Pollinations',
  puter: 'Puter',
  openrouter: 'OpenRouter',
  gemini: 'Google Gemini',
  claude: 'Anthropic Claude',
  openai: 'OpenAI',
  ollama: 'Local Ollama',
  'builtin-smart': 'offline templates',
};

export const DEFAULT_ENDPOINTS: Record<Exclude<ProviderMode, 'builtin-smart'>, string> = {
  pollinations: 'https://text.pollinations.ai/openai',
  puter: 'https://js.puter.com/v2/',
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
  gemini: 'https://generativelanguage.googleapis.com/v1beta',
  claude: 'https://api.anthropic.com/v1/messages',
  openai: 'https://api.openai.com/v1/chat/completions',
  ollama: 'http://localhost:11434',
};

export const POLLINATIONS_TIMEOUT_MS = 45_000;
export const PUTER_SDK_URL = 'https://js.puter.com/v2/';
export const PUTER_SDK_TIMEOUT_MS = 15_000;
export const PUTER_CHAT_TIMEOUT_MS = 60_000;
export const MAX_OUTPUT_TOKENS = 16000;

export function isRemoteProvider(config?: ProviderConfig): config is ProviderConfig & { mode: Exclude<ProviderMode, 'builtin-smart'> } {
  return !!config && config.mode !== 'builtin-smart';
}
