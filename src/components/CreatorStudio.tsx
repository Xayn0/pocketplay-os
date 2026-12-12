import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  AppWindow,
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
  ExternalLink,
  KeyRound,
  Layout,
  Palette,
  ShieldCheck,
  Tag,
  User,
  Wand2,
  X,
} from 'lucide-react';
import {
  PRESET_PALETTES,
  type BuildProgressEvent,
  type ButtonLayout,
  type ProviderConfig,
  type ProviderMode,
  type ThemePalette,
  type ToyApp,
} from '../types/os';
import {
  DEFAULT_MODELS,
  MODEL_PRESETS,
  PROVIDER_DISPLAY_NAMES,
  SKILL_REGISTRY,
  blueprintFromTraits,
  describeBlueprint,
  getGuidedIntakeChips,
  routeSkills,
  synthesizeToy,
} from '../engine';
import { hasEnvApiKeyForMode } from '../config/envKeys';
import { utf8ByteLength, verifyAndRepairToy } from '../runtime';
import { ToyIcon } from './HomeScreen';

const PROMPT_IDEAS = [
  { label: 'Sudoku 9×9 Puzzle', prompt: 'Playable 9x9 Sudoku puzzle with Easy/Hard modes and pencil notes' },
  { label: 'PDF & Markdown Notes', prompt: 'PDF Reader and Markdown notes organizer with clean dark mode' },
  { label: 'Expense Tracker', prompt: 'Personal expense tracker with monthly budget categories and chart' },
  { label: 'Flappy × Angry Birds (Moon)', prompt: 'Flappy Bird × Angry Birds in Moon Gravity' },
  { label: 'Orbit Gravity Sandbox', prompt: 'Orbit Gravity Sandbox' },
  { label: 'Lo-Fi Drum & Synth Pad', prompt: 'Lo-Fi Drum & Synth Pad' },
  { label: 'Pomodoro Focus Timer', prompt: 'Pomodoro Focus Timer' },
  { label: 'Physics Study Flashcards', prompt: 'Physics Study Flashcards' },
];

const LAYOUT_OPTIONS: Array<{ id: ButtonLayout; label: string }> = [
  { id: 'bottom', label: 'Bottom' },
  { id: 'top', label: 'Top' },
  { id: 'floating-right', label: 'Floating Right' },
  { id: 'minimal', label: 'Minimal' },
];

const ENGINE_CHIPS: Array<{ mode: ProviderMode; label: string; isByok?: boolean }> = [
  { mode: 'pollinations', label: 'Free Open AI (No Key)' },
  { mode: 'puter', label: 'Puter AI (Free Claude/GPT)' },
  { mode: 'openrouter', label: 'OpenRouter (Free/Paid)', isByok: true },
  { mode: 'gemini', label: 'Gemini (Free Tier)', isByok: true },
  { mode: 'claude', label: 'Claude', isByok: true },
  { mode: 'openai', label: 'OpenAI', isByok: true },
  { mode: 'ollama', label: 'Ollama' },
  { mode: 'builtin-smart', label: 'Offline Templates' },
];

const BYOK_KEY_LINKS: Partial<Record<ProviderMode, { label: string; href: string }>> = {
  openrouter: { label: 'openrouter.ai/keys', href: 'https://openrouter.ai/keys' },
  gemini: { label: 'aistudio.google.com/apikey', href: 'https://aistudio.google.com/apikey' },
  claude: { label: 'console.anthropic.com', href: 'https://console.anthropic.com/settings/keys' },
  openai: { label: 'platform.openai.com', href: 'https://platform.openai.com/api-keys' },
};

function isByokMode(mode: ProviderMode): boolean {
  return mode === 'openrouter' || mode === 'gemini' || mode === 'claude' || mode === 'openai';
}

export interface CreatorStudioProps {
  defaultCreatorName?: string;
  defaultButtonLayout?: ButtonLayout;
  provider: ProviderConfig;
  onUpdateProvider?: (config: ProviderConfig) => void;
  onClose: () => void;
  onCreated: (app: ToyApp) => void;
}

export function CreatorStudio({
  defaultCreatorName = '',
  defaultButtonLayout = 'bottom',
  provider,
  onUpdateProvider,
  onClose,
  onCreated,
}: CreatorStudioProps) {
  const [prompt, setPrompt] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [selectedPalette, setSelectedPalette] = useState<ThemePalette | null>(null);
  const [buttonLayout, setButtonLayout] = useState<ButtonLayout>(defaultButtonLayout);
  const [creatorName, setCreatorName] = useState(defaultCreatorName);
  const [activeProvider, setActiveProvider] = useState<ProviderConfig>({ ...provider });
  const [keyDrawerOpen, setKeyDrawerOpen] = useState<boolean>(
    () => isByokMode(provider.mode) && !provider.apiKey?.trim() && !hasEnvApiKeyForMode(provider.mode),
  );
  const [building, setBuilding] = useState(false);
  const [progress, setProgress] = useState<BuildProgressEvent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [providerFailed, setProviderFailed] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setActiveProvider({ ...provider });
  }, [provider]);

  const updateEngine = (patch: Partial<ProviderConfig>) => {
    const nextMode = patch.mode ?? activeProvider.mode;
    const modeChanged = patch.mode !== undefined && patch.mode !== activeProvider.mode;
    const next: ProviderConfig = {
      ...activeProvider,
      ...patch,
      ...(modeChanged && nextMode !== 'builtin-smart'
        ? { model: DEFAULT_MODELS[nextMode] }
        : {}),
    };
    setActiveProvider(next);
    onUpdateProvider?.(next);
    setError(null);
    setProviderFailed(false);
    if (modeChanged) {
      const needsKey = isByokMode(nextMode) && !next.apiKey?.trim() && !hasEnvApiKeyForMode(nextMode);
      setKeyDrawerOpen(needsKey);
    }
    return next;
  };

  useEffect(() => () => abortRef.current?.abort(), []);

  const handleClose = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    onClose();
  };

  const liveRoute = useMemo(
    () => routeSkills(prompt.trim() || 'Playable 9x9 Sudoku puzzle with notes'),
    [prompt],
  );

  const offlineMatchLabel = useMemo(
    () => describeBlueprint(blueprintFromTraits(liveRoute.traits)),
    [liveRoute.traits],
  );

  const guidedChips = useMemo(
    () => getGuidedIntakeChips(liveRoute.category).slice(0, 10),
    [liveRoute.category],
  );

  const appendFragment = (fragment: string) => {
    setError(null);
    setProviderFailed(false);
    setPrompt((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return fragment;
      if (trimmed.toLowerCase().includes(fragment.toLowerCase())) return prev;
      return `${trimmed}, ${fragment}`;
    });
  };

  const executeSynthesis = async (targetProvider: ProviderConfig, allowOfflineFallback: boolean) => {
    if (building) return;
    const cleanPrompt = prompt.trim();
    if (!cleanPrompt) {
      setError('Describe what you want to build first (or tap an Instant Idea below).');
      setProviderFailed(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;
    setBuilding(true);
    setError(null);
    setProviderFailed(false);
    setProgress({
      stage: 'intake',
      label: 'Starting synthesis pipeline...',
      progress: 0.05,
    });

    try {
      const preflight = verifyAndRepairToy(
        '<!doctype html><html><head><meta name="viewport" content="width=device-width"></head><body><main>ok</main></body></html>',
        { prompt: cleanPrompt },
      );
      if (!preflight.report.passed) {
        setError(preflight.report.errors.join(' · ') || 'Prompt blocked by safety policy.');
        setBuilding(false);
        return;
      }

      const app = await synthesizeToy({
        prompt: cleanPrompt,
        provider: targetProvider,
        allowOfflineFallback,
        customization: {
          ...(customTitle.trim() ? { title: customTitle.trim() } : {}),
          ...(selectedPalette ? { palette: selectedPalette, badgeColor: selectedPalette.primary } : {}),
          buttonLayout,
          ...(creatorName.trim() ? { creatorName: creatorName.trim() } : {}),
        },
        onProgress: (ev) => {
          if (!signal.aborted) setProgress(ev);
        },
        signal,
      });
      if (signal.aborted) return;

      const currentVersion =
        app.versions.find((v) => v.version === app.currentVersion) ?? app.versions[app.versions.length - 1];
      if (currentVersion) {
        const verified = verifyAndRepairToy(currentVersion.html, {
          title: app.customization.title,
          prompt: cleanPrompt,
        });
        if (!verified.report.passed) {
          setError(verified.report.errors.join(' · ') || 'Toy failed safety verification.');
          setProviderFailed(targetProvider.mode !== 'builtin-smart');
          setBuilding(false);
          return;
        }
        currentVersion.html = verified.html;
        currentVersion.sizeBytes = utf8ByteLength(verified.html);
        currentVersion.verificationScore = verified.report.score;
      }

      abortRef.current = null;
      onCreated(app);
    } catch (err) {
      if (signal.aborted) return;
      setError(err instanceof Error ? err.message : 'Failed to synthesize app.');
      setProviderFailed(targetProvider.mode !== 'builtin-smart');
      setBuilding(false);
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    await executeSynthesis(activeProvider, activeProvider.mode === 'builtin-smart');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Creator Studio"
    >
      <div
        data-testid="creator-modal"
        className="w-full sm:max-w-2xl max-h-[92vh] rounded-t-2xl sm:rounded-xl bg-[#1a1b20] border border-[#2f323e] text-slate-100 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#2b2e38] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-8 w-8 rounded-lg bg-[#ff6d5a]/15 border border-[#ff6d5a]/30 text-[#ff6d5a] flex items-center justify-center shrink-0">
              <AppWindow size={17} />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold leading-tight">App Builder</h2>
              <p className="text-xs text-slate-400 truncate">
                {activeProvider.mode === 'builtin-smart'
                  ? 'Offline Smart Synthesizer · 8 interactive OS engines'
                  : `Live AI synthesis via ${PROVIDER_DISPLAY_NAMES[activeProvider.mode]}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close Creator Studio"
            className="h-8 w-8 rounded-md bg-[#23252d] hover:bg-[#2d303a] border border-white/8 flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4 os-scroll">
          {/* AI Engine Selector Bar */}
          <div
            data-testid="creator-engine-bar"
            className="rounded-lg bg-[#22242c] border border-[#2e323d] p-3 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                <Cpu size={13} className="text-[#ff6d5a]" />
                AI Generation Engine
              </span>
              {(isByokMode(activeProvider.mode) || activeProvider.mode === 'ollama') && (
                <button
                  type="button"
                  data-testid="creator-apikey-toggle"
                  onClick={() => setKeyDrawerOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-amber-500/12 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 transition cursor-pointer"
                >
                  <KeyRound size={11} />
                  {activeProvider.mode === 'ollama'
                    ? 'Ollama Endpoint'
                    : activeProvider.apiKey?.trim() || hasEnvApiKeyForMode(activeProvider.mode)
                      ? 'API Key Ready'
                      : 'Paste API Key'}
                  {keyDrawerOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {ENGINE_CHIPS.map((eng) => {
                const selected = activeProvider.mode === eng.mode;
                return (
                  <button
                    key={eng.mode}
                    type="button"
                    data-testid={`engine-chip-${eng.mode}`}
                    onClick={() => updateEngine({ mode: eng.mode })}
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

            {(activeProvider.mode === 'pollinations' || activeProvider.mode === 'puter') && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
                  Model:
                </span>
                {MODEL_PRESETS[activeProvider.mode].map((preset) => {
                  const currentModel =
                    activeProvider.model || DEFAULT_MODELS[activeProvider.mode as Exclude<ProviderMode, 'builtin-smart'>];
                  const isActive = currentModel === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => updateEngine({ model: preset.id })}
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
            {keyDrawerOpen && (isByokMode(activeProvider.mode) || activeProvider.mode === 'ollama') && (
              <div
                data-testid="creator-apikey-drawer"
                className="pt-2.5 mt-1 border-t border-white/8 space-y-2"
              >
                {isByokMode(activeProvider.mode) ? (
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-300 font-medium">
                        {PROVIDER_DISPLAY_NAMES[activeProvider.mode]} API Key (stored locally in browser)
                      </span>
                      {hasEnvApiKeyForMode(activeProvider.mode) && !activeProvider.apiKey?.trim() && (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/12 text-emerald-300 border border-emerald-500/25 font-medium">
                          Loaded from .env.local
                        </span>
                      )}
                    </div>
                    <input
                      type="password"
                      data-testid="creator-apikey-input"
                      value={activeProvider.apiKey ?? ''}
                      onChange={(e) => updateEngine({ apiKey: e.target.value })}
                      placeholder={
                        hasEnvApiKeyForMode(activeProvider.mode)
                          ? 'Using .env.local key (paste here to override)...'
                          : 'Paste your API key...'
                      }
                      className="w-full rounded-md bg-[#141519] border border-[#2f323e] focus:border-[#ff6d5a]/70 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                      {BYOK_KEY_LINKS[activeProvider.mode] && (
                        <a
                          href={BYOK_KEY_LINKS[activeProvider.mode]!.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#ff8a7a] hover:underline font-medium"
                        >
                          Get key at {BYOK_KEY_LINKS[activeProvider.mode]!.label}
                          <ExternalLink size={11} />
                        </a>
                      )}
                      {activeProvider.mode !== 'openrouter' && (
                        <a
                          href="https://openrouter.ai/keys"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-slate-400 hover:text-slate-200 hover:underline"
                        >
                          OpenRouter Keys ↗
                        </a>
                      )}
                      {activeProvider.mode !== 'gemini' && (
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
                      value={activeProvider.endpoint ?? ''}
                      onChange={(e) => updateEngine({ endpoint: e.target.value })}
                      placeholder="http://localhost:11434"
                      className="w-full rounded-md bg-[#141519] border border-[#2f323e] px-3 py-1.5 text-xs text-slate-100 outline-none focus:border-[#ff6d5a]/70"
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
                    Model:
                  </span>
                  {(MODEL_PRESETS[activeProvider.mode as Exclude<ProviderMode, 'builtin-smart'>] ?? []).map((preset) => {
                    const currentModel =
                      activeProvider.model || DEFAULT_MODELS[activeProvider.mode as Exclude<ProviderMode, 'builtin-smart'>];
                    const isActive = currentModel === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => updateEngine({ model: preset.id })}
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

          {/* Prompt textarea */}
          <div className="space-y-1.5">
            <label htmlFor="creator-prompt" className="text-xs font-semibold text-slate-300">
              Describe your app
            </label>
            <textarea
              id="creator-prompt"
              data-testid="creator-prompt-input"
              rows={3}
              value={prompt}
              onChange={(e) => {
                setPrompt(e.target.value);
                setError(null);
                setProviderFailed(false);
              }}
              placeholder="e.g. Playable 9x9 Sudoku puzzle with Easy/Hard modes, or PDF & Markdown notes reader..."
              className="w-full rounded-lg bg-[#141519] border border-[#2f323e] focus:border-[#ff6d5a]/70 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none resize-none"
            />
          </div>

          {/* App Name Override + Live Derived Preview */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="flex-1 flex items-center gap-2 rounded-lg bg-[#141519] border border-[#2e323d] focus-within:border-[#ff6d5a]/70 px-3 py-1.5">
              <Tag size={13} className="text-slate-400 shrink-0" />
              <input
                type="text"
                data-testid="creator-title-input"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder={`Auto name: ${liveRoute.traits.suggestedTitle}`}
                aria-label="App Name (Optional)"
                className="w-full bg-transparent text-xs text-slate-100 placeholder:text-slate-500 outline-none"
              />
            </div>
            <div className="inline-flex items-center gap-2 rounded-lg bg-[#22242c] border border-[#2e323d] px-3 py-1.5 text-xs text-slate-300 shrink-0">
              <ToyIcon icon={liveRoute.traits.suggestedIcon} size={14} className="text-[#ff6d5a]" />
              <span className="font-medium truncate max-w-[160px]">
                {customTitle.trim() || liveRoute.traits.suggestedTitle}
              </span>
              <span className="text-[10px] font-mono text-slate-500 capitalize">({liveRoute.category})</span>
            </div>
          </div>

          {/* Starter Idea Chips */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Templates &amp; Ideas
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PROMPT_IDEAS.map((idea) => (
                <button
                  key={idea.label}
                  type="button"
                  onClick={() => {
                    setPrompt(idea.prompt);
                    setError(null);
                    setProviderFailed(false);
                  }}
                  className="px-2.5 py-1 rounded-md text-xs font-medium bg-[#22242c] hover:bg-[#2c2f3a] text-slate-200 border border-[#303441] transition cursor-pointer"
                >
                  {idea.label}
                </button>
              ))}
            </div>
          </div>

          {/* Live Auto-Selected Skill Router */}
          <div className="rounded-lg bg-[#22242c] border border-[#2e323d] p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
                <Cpu size={13} className="text-[#ff6d5a]" />
                <span>Auto-Selected Skill Router</span>
              </div>
              <span className="text-[11px] text-slate-400">
                {activeProvider.mode === 'builtin-smart'
                  ? liveRoute.traits.matchedKnownArchetype
                    ? `Offline template: ${offlineMatchLabel}`
                    : `Unmatched offline prompt (${liveRoute.traits.suggestedTitle})`
                  : `${liveRoute.traits.suggestedTitle} · ${liveRoute.category}`}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {liveRoute.skills.map((skillId) => {
                const skill = SKILL_REGISTRY[skillId];
                return (
                  <span
                    key={skillId}
                    title={skill?.tagline}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-[#191a20] text-slate-300 border border-[#2f333f]"
                  >
                    <Wand2 size={10} className="text-[#ff6d5a]" />
                    {skill?.name ?? skillId}
                  </span>
                );
              })}
            </div>
            {activeProvider.mode === 'builtin-smart' && !liveRoute.traits.matchedKnownArchetype && prompt.trim() && (
              <div className="rounded-md bg-amber-500/10 border border-amber-500/25 px-2.5 py-2 text-[11px] text-amber-200 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Offline Templates covers 8 built-in engines (Arcade, Sudoku/Puzzle, Physics, Synth, Art, Timer, Converter, Study). Switch to live AI for custom apps like &ldquo;{liveRoute.traits.suggestedTitle}&rdquo;.
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateEngine({ mode: 'pollinations' })}
                    className="px-2 py-1 rounded bg-[#ff6d5a] text-white font-semibold cursor-pointer"
                  >
                    Use Pollinations
                  </button>
                  <button
                    type="button"
                    onClick={() => updateEngine({ mode: 'puter' })}
                    className="px-2 py-1 rounded bg-[#2d303c] text-slate-100 border border-white/10 font-medium cursor-pointer"
                  >
                    Use Puter AI
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Guided Intake Modifier Chips */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Modifiers
            </div>
            <div className="flex flex-wrap gap-1.5">
              {guidedChips.map((chip) => {
                const applied = prompt.toLowerCase().includes(chip.promptFragment.toLowerCase());
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => appendFragment(chip.promptFragment)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border transition cursor-pointer ${
                      applied
                        ? 'bg-[#ff6d5a]/15 text-[#ff8a7a] border-[#ff6d5a]/40'
                        : 'bg-[#22242c] text-slate-300 border-[#2e323d] hover:bg-[#2a2d38]'
                    }`}
                  >
                    <span>{chip.label}</span>
                    {applied && <Check size={12} />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Personalization Controls: Palette, Button Layout, Creator Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-0.5">
            <div className="rounded-lg bg-[#22242c] border border-[#2e323d] p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Palette size={13} className="text-[#ff6d5a]" />
                  Color Palette
                </span>
                <span className="text-[11px] text-slate-400">
                  {selectedPalette ? selectedPalette.name : 'Auto'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedPalette(null)}
                  className={`px-2 py-1 rounded text-[11px] font-medium border cursor-pointer ${
                    selectedPalette === null
                      ? 'bg-white/12 text-white border-white/25'
                      : 'bg-[#191a20] text-slate-400 border-[#2e323d]'
                  }`}
                >
                  Auto
                </button>
                {PRESET_PALETTES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    title={p.name}
                    aria-label={`Palette ${p.name}`}
                    onClick={() => setSelectedPalette(p)}
                    className={`h-6 w-6 rounded-md border transition-transform cursor-pointer ${
                      selectedPalette?.id === p.id
                        ? 'ring-2 ring-[#ff6d5a] scale-110 border-white'
                        : 'border-white/15 hover:scale-105'
                    }`}
                    style={{ background: p.primary }}
                  />
                ))}
              </div>
            </div>

            <div className="rounded-lg bg-[#22242c] border border-[#2e323d] p-3 space-y-2.5">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <Layout size={13} className="text-slate-400" />
                  Control Layout
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {LAYOUT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setButtonLayout(opt.id)}
                      className={`px-2 py-1.5 rounded text-[11px] font-medium border transition cursor-pointer ${
                        buttonLayout === opt.id
                          ? 'bg-white/12 text-white border-white/25'
                          : 'bg-[#191a20] text-slate-400 border-[#2e323d] hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="creator-name-input"
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-300"
                >
                  <User size={12} className="text-slate-400" />
                  Made For (Optional)
                </label>
                <input
                  id="creator-name-input"
                  type="text"
                  value={creatorName}
                  onChange={(e) => setCreatorName(e.target.value)}
                  placeholder="Your name..."
                  className="w-full rounded-md bg-[#141519] border border-[#2f323e] px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-[#ff6d5a]/70"
                />
              </div>
            </div>
          </div>

          {/* Live Build Progress */}
          {building && progress && (
            <div className="rounded-lg bg-[#22242c] border border-[#323642] p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-100">{progress.label}</span>
                <span className="font-mono text-[#ff8a7a]">{Math.round(progress.progress * 100)}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-[#141519] overflow-hidden">
                <div
                  className="h-full bg-[#ff6d5a] transition-all duration-200"
                  style={{ width: `${Math.max(8, Math.round(progress.progress * 100))}%` }}
                />
              </div>
              {progress.detail && <div className="text-[11px] text-slate-400 truncate">{progress.detail}</div>}
            </div>
          )}

          {/* Error Display + 1-Click Recovery */}
          {error && (
            <div
              role="alert"
              data-testid="creator-error-banner"
              className="rounded-lg bg-rose-950/50 border border-rose-500/40 p-3.5 text-xs text-rose-100 space-y-2.5"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle size={15} className="shrink-0 text-rose-400 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-semibold text-rose-200">
                    {providerFailed
                      ? `${PROVIDER_DISPLAY_NAMES[activeProvider.mode]} did not complete this app (nothing was added to Home)`
                      : 'Could not create app'}
                  </div>
                  <p className="text-rose-200/90 leading-relaxed">{error}</p>
                </div>
              </div>
              {providerFailed && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  <button
                    type="button"
                    data-testid="creator-retry-btn"
                    disabled={building}
                    onClick={() => executeSynthesis(activeProvider, false)}
                    className="px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/18 text-slate-100 font-medium border border-white/15 transition cursor-pointer"
                  >
                    Retry AI
                  </button>
                  {activeProvider.mode !== 'puter' && (
                    <button
                      type="button"
                      data-testid="creator-switch-puter-btn"
                      disabled={building}
                      onClick={() => {
                        const next = updateEngine({ mode: 'puter', model: DEFAULT_MODELS.puter });
                        void executeSynthesis(next, false);
                      }}
                      className="px-2.5 py-1.5 rounded-md bg-[#ff6d5a]/15 hover:bg-[#ff6d5a]/25 text-[#ff8a7a] font-medium border border-[#ff6d5a]/35 transition cursor-pointer"
                    >
                      Switch to Puter Free AI
                    </button>
                  )}
                  {activeProvider.mode !== 'openrouter' && (
                    <button
                      type="button"
                      data-testid="creator-switch-byok-btn"
                      disabled={building}
                      onClick={() => {
                        updateEngine({ mode: 'openrouter' });
                        setKeyDrawerOpen(true);
                      }}
                      className="px-2.5 py-1.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 font-medium border border-amber-500/35 transition cursor-pointer"
                    >
                      Paste Free API Key
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="creator-fallback-offline-btn"
                    disabled={building}
                    onClick={() => executeSynthesis({ mode: 'builtin-smart' }, true)}
                    className="px-2.5 py-1.5 rounded-md bg-[#262933] hover:bg-[#313542] text-slate-200 font-medium border border-white/12 transition cursor-pointer"
                  >
                    {liveRoute.traits.matchedKnownArchetype
                      ? `Build Offline Template (${offlineMatchLabel})`
                      : `Try Built-In Template (${offlineMatchLabel})`}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Sandbox Transparency Note */}
          <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <ShieldCheck size={13} className="text-emerald-400 shrink-0" />
            <span>
              Toys run offline inside an isolated sandbox with zero ads or trackers. Built-in synthesizer needs no API key.
            </span>
          </p>

          {/* Footer Submit */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-slate-400 truncate">
              Engine:{' '}
              <strong className="text-slate-200">
                {PROVIDER_DISPLAY_NAMES[activeProvider.mode]}
              </strong>
            </span>
            <button
              type="submit"
              data-testid="creator-submit-btn"
              disabled={building}
              className="px-4 py-2 rounded-lg bg-[#ff6d5a] hover:bg-[#f05a46] text-white font-semibold text-xs sm:text-sm disabled:opacity-60 transition inline-flex items-center gap-1.5 cursor-pointer"
            >
              <AppWindow size={15} />
              {building ? 'Synthesizing...' : 'Create & Launch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
