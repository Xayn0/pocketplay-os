import {
  ChevronDown,
  ChevronUp,
  Cpu,
  ExternalLink,
  KeyRound,
} from 'lucide-react';
import type { ProviderConfig, ProviderMode } from '../../types/os';
import { DEFAULT_MODELS, MODEL_PRESETS, PROVIDER_DISPLAY_NAMES } from '../../engine';
import { hasEnvApiKeyForMode } from '../../config/envKeys';

const ENGINE_CHIPS: Array<{ mode: ProviderMode; label: string; isByok?: boolean }> = [
  { mode: 'pollinations', label: 'Pollinations (no key)' },
  { mode: 'puter', label: 'Puter (no key)' },
  { mode: 'openrouter', label: 'OpenRouter', isByok: true },
  { mode: 'gemini', label: 'Gemini', isByok: true },
  { mode: 'claude', label: 'Claude', isByok: true },
  { mode: 'openai', label: 'OpenAI', isByok: true },
  { mode: 'ollama', label: 'Ollama' },
  { mode: 'builtin-smart', label: 'Offline templates' },
];

const BYOK_KEY_LINKS: Partial<Record<ProviderMode, { label: string; href: string }>> = {
  openrouter: { label: 'openrouter.ai/keys', href: 'https://openrouter.ai/keys' },
  gemini: { label: 'aistudio.google.com/apikey', href: 'https://aistudio.google.com/apikey' },
  claude: { label: 'console.anthropic.com', href: 'https://console.anthropic.com/settings/keys' },
  openai: { label: 'platform.openai.com', href: 'https://platform.openai.com/api-keys' },
};

export function isByokMode(mode: ProviderMode): boolean {
  return mode === 'openrouter' || mode === 'gemini' || mode === 'claude' || mode === 'openai';
}

export interface EngineSelectorProps {
  provider: ProviderConfig;
  keyDrawerOpen: boolean;
  onToggleKeyDrawer: () => void;
  onUpdate: (patch: Partial<ProviderConfig>) => void;
}

/** Engine chips, model presets and the API key / Ollama endpoint drawer. */
export function EngineSelector({ provider, keyDrawerOpen, onToggleKeyDrawer, onUpdate }: EngineSelectorProps) {
  return (
    <div
      data-testid="creator-engine-bar"
      className="rounded-lg bg-[#22242c] border border-[#2e323d] p-3 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
          <Cpu size={13} className="text-[#ff6d5a]" />
          Engine
        </span>
        {(isByokMode(provider.mode) || provider.mode === 'ollama') && (
          <button
            type="button"
            data-testid="creator-apikey-toggle"
            onClick={() => onToggleKeyDrawer()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-amber-500/12 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 transition cursor-pointer"
          >
            <KeyRound size={11} />
            {provider.mode === 'ollama'
              ? 'Ollama Endpoint'
              : provider.apiKey?.trim() || hasEnvApiKeyForMode(provider.mode)
                ? 'API Key Ready'
                : 'Paste API Key'}
            {keyDrawerOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {ENGINE_CHIPS.map((eng) => {
          const selected = provider.mode === eng.mode;
          return (
            <button
              key={eng.mode}
              type="button"
              data-testid={`engine-chip-${eng.mode}`}
              onClick={() => onUpdate({ mode: eng.mode })}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition cursor-pointer ${
                selected
                  ? 'bg-[#ff6d5a] text-white border-[#ff6d5a]'
                  : 'bg-[#191a20] text-slate-300 border-[#2e323d] hover:bg-[#2a2d38]'
              }`}
            >
              {eng.label}
            </button>
          );
        })}
      </div>

      {(provider.mode === 'pollinations' || provider.mode === 'puter') && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
            Model:
          </span>
          {MODEL_PRESETS[provider.mode].map((preset) => {
            const currentModel =
              provider.model || DEFAULT_MODELS[provider.mode as Exclude<ProviderMode, 'builtin-smart'>];
            const isActive = currentModel === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onUpdate({ model: preset.id })}
                className={`px-2 py-0.5 rounded text-[10px] font-medium border transition cursor-pointer ${
                  isActive
                    ? 'bg-white/12 text-white border-white/25'
                    : 'bg-[#191a20] text-slate-400 border-[#2e323d] hover:text-slate-200'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Collapsible API key / Ollama config drawer */}
      {keyDrawerOpen && (isByokMode(provider.mode) || provider.mode === 'ollama') && (
        <div
          data-testid="creator-apikey-drawer"
          className="pt-2.5 mt-1 border-t border-white/8 space-y-2"
        >
          {isByokMode(provider.mode) ? (
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-300 font-medium">
                  {PROVIDER_DISPLAY_NAMES[provider.mode]} API Key (stored locally in browser)
                </span>
                {hasEnvApiKeyForMode(provider.mode) && !provider.apiKey?.trim() && (
                  <span className="px-2 py-0.5 rounded bg-emerald-500/12 text-emerald-300 border border-emerald-500/25 font-medium">
                    Loaded from .env.local
                  </span>
                )}
              </div>
              <input
                type="password"
                data-testid="creator-apikey-input"
                value={provider.apiKey ?? ''}
                onChange={(e) => onUpdate({ apiKey: e.target.value })}
                placeholder={
                  hasEnvApiKeyForMode(provider.mode)
                    ? 'Using .env.local key (paste here to override)...'
                    : 'Paste your API key...'
                }
                className="w-full rounded-md bg-[#141519] border border-[#2f323e] focus:border-[#ff6d5a]/70 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 outline-none"
              />
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                {BYOK_KEY_LINKS[provider.mode] && (
                  <a
                    href={BYOK_KEY_LINKS[provider.mode]!.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#ff8a7a] hover:underline font-medium"
                  >
                    Get key at {BYOK_KEY_LINKS[provider.mode]!.label}
                    <ExternalLink size={11} />
                  </a>
                )}
                {provider.mode !== 'openrouter' && (
                  <a
                    href="https://openrouter.ai/keys"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-400 hover:text-slate-200 hover:underline"
                  >
                    OpenRouter Keys ↗
                  </a>
                )}
                {provider.mode !== 'gemini' && (
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-400 hover:text-slate-200 hover:underline"
                  >
                    Gemini Free Key ↗
                  </a>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <label htmlFor="creator-ollama-endpoint" className="text-[11px] font-medium text-slate-300">
                Local Ollama Endpoint
              </label>
              <input
                id="creator-ollama-endpoint"
                type="text"
                value={provider.endpoint ?? ''}
                onChange={(e) => onUpdate({ endpoint: e.target.value })}
                placeholder="http://localhost:11434"
                className="w-full rounded-md bg-[#141519] border border-[#2f323e] px-3 py-1.5 text-xs text-slate-100 outline-none focus:border-[#ff6d5a]/70"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
              Model:
            </span>
            {(MODEL_PRESETS[provider.mode as Exclude<ProviderMode, 'builtin-smart'>] ?? []).map((preset) => {
              const currentModel =
                provider.model || DEFAULT_MODELS[provider.mode as Exclude<ProviderMode, 'builtin-smart'>];
              const isActive = currentModel === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onUpdate({ model: preset.id })}
                  className={`px-2 py-0.5 rounded text-[10px] font-medium border transition cursor-pointer ${
                    isActive
                      ? 'bg-white/12 text-white border-white/25'
                      : 'bg-[#191a20] text-slate-400 border-[#2e323d] hover:text-slate-200'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
