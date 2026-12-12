import { useMemo, useState } from 'react';
import {
  Bot,
  Cpu,
  ExternalLink,
  HardDrive,
  Image,
  KeyRound,
  RotateCcw,
  Settings,
  ShieldCheck,
  Trash2,
  User,
  Vibrate,
  Volume2,
  X,
} from 'lucide-react';
import type { ButtonLayout, ProviderConfig, ProviderMode, ToyApp } from '../types/os';
import { DEFAULT_MODELS } from '../engine';
import { computeAppFootprintBytes, type OsPreferences } from '../runtime';
import { WALLPAPERS, formatBytes } from './HomeScreen';

const PROVIDER_OPTIONS: Array<{ mode: ProviderMode; label: string; desc: string }> = [
  {
    mode: 'builtin-smart',
    label: 'Built-In Smart Synthesizer (Zero API Keys)',
    desc: '100% offline, instant, free forever. No cloud calls or keys needed.',
  },
  {
    mode: 'ollama',
    label: 'Local Ollama (On-Device / LAN)',
    desc: 'Connect to your local Ollama server with automatic offline fallback.',
  },
  {
    mode: 'gemini',
    label: 'Google Gemini (BYOK)',
    desc: 'Bring your own Gemini API key stored locally in your browser.',
  },
  {
    mode: 'claude',
    label: 'Anthropic Claude (BYOK)',
    desc: 'Bring your own Anthropic API key stored locally in your browser.',
  },
  {
    mode: 'openai',
    label: 'OpenAI (BYOK)',
    desc: 'Bring your own OpenAI API key stored locally in your browser.',
  },
];

export interface SettingsModalProps {
  apps: ToyApp[];
  preferences: OsPreferences;
  provider: ProviderConfig;
  onClose: () => void;
  onUpdatePreferences: (update: Partial<OsPreferences>) => void;
  onUpdateProvider: (config: ProviderConfig) => void;
  onCleanSlate: () => void;
  onRestoreStarters: () => void;
}

export function SettingsModal({
  apps,
  preferences,
  provider,
  onClose,
  onUpdatePreferences,
  onUpdateProvider,
  onCleanSlate,
  onRestoreStarters,
}: SettingsModalProps) {
  const [creatorName, setCreatorName] = useState(preferences.creatorName ?? '');
  const [providerDraft, setProviderDraft] = useState<ProviderConfig>({ ...provider });

  const storageRows = useMemo(
    () =>
      apps.map((app) => ({
        id: app.id,
        title: app.customization.title,
        versions: app.versions.length,
        bytes: computeAppFootprintBytes(app),
      })),
    [apps],
  );

  const totalBytes = useMemo(() => storageRows.reduce((s, r) => s + r.bytes, 0), [storageRows]);

  const handleProviderChange = (patch: Partial<ProviderConfig>) => {
    const next = { ...providerDraft, ...patch };
    setProviderDraft(next);
    onUpdateProvider(next);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-md p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="PocketPlay OS Settings"
    >
      <div
        data-testid="settings-modal"
        className="w-full sm:max-w-2xl max-h-[92vh] rounded-t-3xl sm:rounded-3xl os-glass-strong text-slate-100 shadow-2xl flex flex-col overflow-hidden border border-white/15"
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-2xl bg-cyan-400/20 border border-cyan-400/35 text-cyan-300 flex items-center justify-center">
              <Settings size={19} />
            </span>
            <div>
              <h2 className="text-base font-bold leading-tight">PocketPlay OS Settings</h2>
              <p className="text-xs text-slate-400">Personalize your OS, AI engine, and local vault</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="h-9 w-9 rounded-xl bg-white/5 hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 os-scroll">
          {/* OS Wallpaper */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 inline-flex items-center gap-1.5">
              <Image size={13} className="text-cyan-400" />
              OS Wallpaper
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {WALLPAPERS.map((wp) => {
                const active = (preferences.wallpaper ?? 'midnight-neon') === wp.id;
                return (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => onUpdatePreferences({ wallpaper: wp.id })}
                    className={`rounded-2xl p-2 border text-left transition cursor-pointer ${
                      active
                        ? 'border-cyan-400 bg-cyan-400/15 ring-1 ring-cyan-400/50'
                        : 'border-white/10 bg-slate-900/60 hover:bg-white/10'
                    }`}
                  >
                    <div
                      className="h-10 w-full rounded-xl border border-white/15 mb-1.5"
                      style={{ background: wp.preview }}
                    />
                    <div className="text-[11px] font-semibold truncate">{wp.name}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Personal Defaults & Toggles */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl bg-slate-900/60 border border-white/10 p-3.5 space-y-2">
              <label
                htmlFor="settings-creator-name"
                className="text-xs font-bold text-slate-300 inline-flex items-center gap-1.5"
              >
                <User size={13} className="text-emerald-400" />
                Default Creator Name
              </label>
              <input
                id="settings-creator-name"
                type="text"
                value={creatorName}
                onChange={(e) => {
                  setCreatorName(e.target.value);
                  onUpdatePreferences({ creatorName: e.target.value.trim() || undefined });
                }}
                placeholder="Shown on new toys (e.g. Xayn)"
                className="w-full rounded-xl bg-slate-950/70 border border-white/10 px-3 py-2 text-xs outline-none focus:border-cyan-400/70"
              />
              <div className="pt-1">
                <label htmlFor="settings-default-layout" className="block text-[11px] text-slate-400 mb-1">
                  Default Control Layout
                </label>
                <select
                  id="settings-default-layout"
                  value={preferences.defaultButtonLayout ?? 'bottom'}
                  onChange={(e) =>
                    onUpdatePreferences({ defaultButtonLayout: e.target.value as ButtonLayout })
                  }
                  className="w-full rounded-xl bg-slate-950/80 border border-white/10 px-3 py-1.5 text-xs outline-none"
                >
                  <option value="bottom">Bottom Thumb Bar</option>
                  <option value="top">Top Controls</option>
                  <option value="floating-right">Floating Right Rail</option>
                  <option value="minimal">Minimal Canvas</option>
                </select>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-900/60 border border-white/10 p-3.5 space-y-3">
              <div className="text-xs font-bold text-slate-300">Feedback & Ergonomics</div>
              <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
                <span className="inline-flex items-center gap-2 text-slate-200">
                  <Vibrate size={15} className="text-violet-400" />
                  Haptic Feedback
                </span>
                <input
                  type="checkbox"
                  checked={preferences.hapticsEnabled !== false}
                  onChange={(e) => onUpdatePreferences({ hapticsEnabled: e.target.checked })}
                  className="h-4 w-4 accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
                <span className="inline-flex items-center gap-2 text-slate-200">
                  <Volume2 size={15} className="text-sky-400" />
                  Sound Effects Allowed
                </span>
                <input
                  type="checkbox"
                  checked={preferences.soundEnabled !== false}
                  onChange={(e) => onUpdatePreferences({ soundEnabled: e.target.checked })}
                  className="h-4 w-4 accent-cyan-400 cursor-pointer"
                />
              </label>
            </div>
          </section>

          {/* AI Engine Selector */}
          <section className="rounded-2xl bg-slate-900/65 border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200 inline-flex items-center gap-1.5">
                <Cpu size={14} className="text-cyan-400" />
                AI Generation Engine
              </h3>
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300 font-semibold">
                <ShieldCheck size={13} />
                Offline Fallback Always Active
              </span>
            </div>

            <div className="space-y-1.5">
              {PROVIDER_OPTIONS.map((opt) => {
                const selected = providerDraft.mode === opt.mode;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    onClick={() => handleProviderChange({ mode: opt.mode })}
                    className={`w-full rounded-xl p-2.5 border text-left transition cursor-pointer ${
                      selected
                        ? 'bg-cyan-400/15 border-cyan-400/50 text-slate-100'
                        : 'bg-slate-950/60 border-white/8 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <div className="text-xs font-bold">{opt.label}</div>
                    <div className="text-[11px] text-slate-400">{opt.desc}</div>
                  </button>
                );
              })}
            </div>

            {providerDraft.mode !== 'builtin-smart' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-white/10">
                <div className="space-y-1">
                  <label htmlFor="provider-model" className="text-[11px] font-semibold text-slate-300">
                    Model Name
                  </label>
                  <input
                    id="provider-model"
                    type="text"
                    value={providerDraft.model ?? ''}
                    onChange={(e) => handleProviderChange({ model: e.target.value })}
                    placeholder={DEFAULT_MODELS[providerDraft.mode]}
                    className="w-full rounded-xl bg-slate-950/80 border border-white/10 px-3 py-1.5 text-xs outline-none focus:border-cyan-400/60"
                  />
                </div>

                {providerDraft.mode === 'ollama' ? (
                  <div className="space-y-1">
                    <label htmlFor="provider-endpoint" className="text-[11px] font-semibold text-slate-300">
                      Ollama Endpoint
                    </label>
                    <input
                      id="provider-endpoint"
                      type="text"
                      value={providerDraft.endpoint ?? ''}
                      onChange={(e) => handleProviderChange({ endpoint: e.target.value })}
                      placeholder="http://localhost:11434"
                      className="w-full rounded-xl bg-slate-950/80 border border-white/10 px-3 py-1.5 text-xs outline-none focus:border-cyan-400/60"
                    />
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label
                      htmlFor="provider-apikey"
                      className="text-[11px] font-semibold text-slate-300 inline-flex items-center gap-1"
                    >
                      <KeyRound size={11} className="text-amber-300" />
                      API Key (Local Browser Only)
                    </label>
                    <input
                      id="provider-apikey"
                      type="password"
                      value={providerDraft.apiKey ?? ''}
                      onChange={(e) => handleProviderChange({ apiKey: e.target.value })}
                      placeholder="Paste your key..."
                      className="w-full rounded-xl bg-slate-950/80 border border-white/10 px-3 py-1.5 text-xs outline-none focus:border-cyan-400/60"
                    />
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Local App Vault Storage & Reset */}
          <section className="rounded-2xl bg-slate-900/65 border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200 inline-flex items-center gap-1.5">
                <HardDrive size={14} className="text-violet-400" />
                Local App Vault
              </h3>
              <span className="text-xs font-mono text-slate-300">
                {apps.length} apps · {formatBytes(totalBytes)}
              </span>
            </div>

            {storageRows.length > 0 && (
              <div className="max-h-32 overflow-y-auto space-y-1 os-scroll pr-1">
                {storageRows.map((row) => (
                  <div
                    key={row.id}
                    className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-slate-950/60"
                  >
                    <span className="truncate font-medium">
                      {row.title} <span className="text-slate-500">({row.versions}v)</span>
                    </span>
                    <span className="font-mono text-[11px] text-slate-400 shrink-0">
                      {formatBytes(row.bytes)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                data-testid="btn-settings-restore-starters"
                onClick={onRestoreStarters}
                className="px-3.5 py-2 rounded-xl bg-cyan-400/15 hover:bg-cyan-400/25 border border-cyan-400/35 text-cyan-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw size={14} />
                Restore Starters
              </button>

              <button
                type="button"
                data-testid="btn-clean-slate"
                onClick={onCleanSlate}
                className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 size={14} />
                Clean Slate (Wipe Vault)
              </button>
            </div>
          </section>

          {/* Companion Lab & Privacy */}
          <section className="space-y-2.5">
            <a
              href="https://xayn0.github.io/evobot-studio/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-violet-500/15 via-cyan-500/10 to-slate-900/70 border border-violet-400/30 hover:border-cyan-400/50 p-3.5 transition group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="h-9 w-9 rounded-xl bg-violet-500/20 border border-violet-400/35 text-violet-200 flex items-center justify-center shrink-0">
                  <Bot size={18} />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-100">Companion Lab: EvoBot Studio</div>
                  <div className="text-[11px] text-slate-400 truncate">
                    Train walking robots &amp; export 9:16 Reels
                  </div>
                </div>
              </div>
              <ExternalLink
                size={15}
                className="text-slate-400 group-hover:text-cyan-300 transition shrink-0"
              />
            </a>

            <div className="flex items-center justify-between px-1 text-[11px] text-slate-400">
              <span>100% local on-device OS · Zero ads or trackers</span>
              <a
                href="./privacy.html"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-cyan-300 hover:text-cyan-200 hover:underline whitespace-nowrap"
              >
                Privacy Policy ↗
              </a>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
