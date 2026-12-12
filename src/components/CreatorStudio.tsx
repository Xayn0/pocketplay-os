import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
  ExternalLink,
  KeyRound,
  Layout,
  Palette,
  ShieldCheck,
  Sparkles,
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

const PROMPT_IDEAS = [
  { label: 'Sudoku 9×9 Puzzle', prompt: 'Playable 9x9 Sudoku puzzle with Easy/Hard modes and pencil notes' },
  { label: 'Flappy × Angry Birds (Moon)', prompt: 'Flappy Bird × Angry Birds in Moon Gravity' },
  { label: 'Neon Space Dodger', prompt: 'Neon Space Dodger with Turbo Mode' },
  { label: 'Orbit Gravity Sandbox', prompt: 'Orbit Gravity Sandbox' },
  { label: 'Lo-Fi Drum & Synth Pad', prompt: 'Lo-Fi Drum & Synth Pad' },
  { label: 'Symmetry Mandala Painter', prompt: 'Symmetry Mandala Painter' },
  { label: 'Pomodoro Focus Timer', prompt: 'Pomodoro Focus Timer for Xayn' },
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

  // Cancel any in-flight synthesis when the studio unmounts.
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
      // Pre-generation prompt safety gate before invoking built-in or remote providers.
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
      setError(err instanceof Error ? err.message : 'Failed to synthesize toy.');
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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-md p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Creator Studio"
    >
      <div
        data-testid="creator-modal"
        className="w-full sm:max-w-2xl max-h-[92vh] rounded-t-3xl sm:rounded-3xl os-glass-strong text-slate-100 shadow-2xl flex flex-col overflow-hidden border border-white/15"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-2xl bg-gradient-to-br from-cyan-400 to-violet-500 text-slate-950 flex items-center justify-center shadow-lg">
              <Sparkles size={19} />
            </span>
            <div>
              <h2 className="text-base font-bold leading-tight">Creator Studio</h2>
              <p className="text-xs text-slate-400">
                {activeProvider.mode === 'builtin-smart'
                  ? 'Built instantly offline with 8 interactive OS app engines'
                  : `Live AI synthesis via ${PROVIDER_DISPLAY_NAMES[activeProvider.mode]} (no silent fake fallbacks)`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close Creator Studio"
            className="h-9 w-9 rounded-xl bg-white/5 hover:bg-white/15 flex items-center justify-center transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4 os-scroll">
          {/* Compact AI Engine Selector Bar */}
          <div
            data-testid="creator-engine-bar"
            className="rounded-2xl bg-slate-900/70 border border-white/12 p-3 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                <Cpu size={13} className="text-cyan-400" />
                AI Generation Engine
              </span>
              {(isByokMode(activeProvider.mode) || activeProvider.mode === 'ollama') && (
                <button
                  type="button"
                  data-testid="creator-apikey-toggle"
                  onClick={() => setKeyDrawerOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 border border-amber-400/35 transition cursor-pointer"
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
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
                      selected
                        ? 'bg-gradient-to-r from-cyan-400 to-violet-500 text-slate-950 border-transparent shadow-sm'
                        : 'bg-slate-950/60 text-slate-300 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    {eng.label}
                  </button>
                );
              })}
            </div>

            {(activeProvider.mode === 'pollinations' || activeProvider.mode === 'puter') && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
                  Model:
                </span>
                {MODEL_PRESETS[activeProvider.mode].map((preset) => {
                  const currentModel = activeProvider.model || DEFAULT_MODELS[activeProvider.mode as Exclude<ProviderMode, 'builtin-smart'>];
                  const isActive = currentModel === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => updateEngine({ model: preset.id })}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold border transition cursor-pointer ${
                        isActive
                          ? 'bg-cyan-400/20 text-cyan-200 border-cyan-400/50'
                          : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Collapsible inline API key / Ollama config drawer */}
            {keyDrawerOpen && (isByokMode(activeProvider.mode) || activeProvider.mode === 'ollama') && (
              <div
                data-testid="creator-apikey-drawer"
                className="pt-2 mt-1 border-t border-white/10 space-y-2"
              >
                {isByokMode(activeProvider.mode) ? (
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-300 font-semibold">
                        {PROVIDER_DISPLAY_NAMES[activeProvider.mode]} API Key (stored locally in browser)
                      </span>
                      {hasEnvApiKeyForMode(activeProvider.mode) && !activeProvider.apiKey?.trim() && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-400/15 text-emerald-300 border border-emerald-400/35 font-semibold">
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
                      className="w-full rounded-xl bg-slate-950/80 border border-white/15 focus:border-cyan-400/60 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 outline-none"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                      <div className="flex flex-wrap items-center gap-2">
                        {BYOK_KEY_LINKS[activeProvider.mode] && (
                          <a
                            href={BYOK_KEY_LINKS[activeProvider.mode]!.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 hover:underline font-semibold"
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
                            className="text-slate-400 hover:text-cyan-300 hover:underline"
                          >
                            OpenRouter Keys ↗
                          </a>
                        )}
                        {activeProvider.mode !== 'gemini' && (
                          <a
                            href="https://aistudio.google.com/apikey"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-slate-400 hover:text-cyan-300 hover:underline"
                          >
                            Gemini Free Key ↗
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label htmlFor="creator-ollama-endpoint" className="text-[11px] font-semibold text-slate-300">
                      Local Ollama Endpoint
                    </label>
                    <input
                      id="creator-ollama-endpoint"
                      type="text"
                      value={activeProvider.endpoint ?? ''}
                      onChange={(e) => updateEngine({ endpoint: e.target.value })}
                      placeholder="http://localhost:11434"
                      className="w-full rounded-xl bg-slate-950/80 border border-white/15 px-3 py-1.5 text-xs text-slate-100 outline-none focus:border-cyan-400/60"
                    />
                  </div>
                )}

                {/* Quick model presets */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
                    Model:
                  </span>
                  {(MODEL_PRESETS[activeProvider.mode as Exclude<ProviderMode, 'builtin-smart'>] ?? []).map((preset) => {
                    const currentModel = activeProvider.model || DEFAULT_MODELS[activeProvider.mode as Exclude<ProviderMode, 'builtin-smart'>];
                    const isActive = currentModel === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => updateEngine({ model: preset.id })}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold border transition cursor-pointer ${
                          isActive
                            ? 'bg-cyan-400/20 text-cyan-200 border-cyan-400/50'
                            : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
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
          <div className="space-y-2">
            <label htmlFor="creator-prompt" className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              What do you want to build?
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
              placeholder="e.g. Playable 9x9 Sudoku puzzle with Easy/Hard modes, or Neon Space Dodger for Xayn..."
              className="w-full rounded-2xl bg-slate-900/80 border border-white/15 focus:border-cyan-400/70 focus:ring-2 focus:ring-cyan-400/20 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 outline-none resize-none"
            />
          </div>

          {/* Starter Idea Chips */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Instant Ideas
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
                  className="px-3 py-1.5 rounded-full text-xs font-medium bg-white/8 hover:bg-cyan-400/20 hover:text-cyan-200 border border-white/10 transition cursor-pointer"
                >
                  {idea.label}
                </button>
              ))}
            </div>
          </div>

          {/* Live Auto-Selected Skill Router */}
          <div className="rounded-2xl bg-slate-900/70 border border-cyan-400/20 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                <Cpu size={14} />
                <span>Auto-Selected Skill Router</span>
              </div>
              <span className="text-[11px] text-slate-400 capitalize">
                {activeProvider.mode === 'builtin-smart'
                  ? `Offline template: ${offlineMatchLabel}`
                  : `${liveRoute.category} · ${liveRoute.traits.suggestedTitle}`}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {liveRoute.skills.map((skillId) => {
                const skill = SKILL_REGISTRY[skillId];
                return (
                  <span
                    key={skillId}
                    title={skill?.tagline}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-cyan-400/12 text-cyan-200 border border-cyan-400/25"
                  >
                    <Wand2 size={11} />
                    {skill?.name ?? skillId}
                  </span>
                );
              })}
            </div>
            {activeProvider.mode === 'builtin-smart' && (
              <p className="text-[11px] text-slate-400">
                Offline Templates builds from 8 built-in interactive engines (Arcade, Puzzle/Sudoku, Physics, Music, Art, Timers, Tools, Study). Switch to Free Open AI or Puter AI above to synthesize arbitrary custom apps from scratch.
              </p>
            )}
          </div>

          {/* Guided Intake Modifier Chips */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Tap to Add Modifiers
            </div>
            <div className="flex flex-wrap gap-1.5">
              {guidedChips.map((chip) => {
                const applied = prompt.toLowerCase().includes(chip.promptFragment.toLowerCase());
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => appendFragment(chip.promptFragment)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
                      applied
                        ? 'bg-violet-500/25 text-violet-200 border-violet-400/50'
                        : 'bg-slate-900/60 text-slate-200 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <span>{chip.emoji}</span>
                    <span>{chip.label}</span>
                    {applied && <Check size={12} />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Personalization Controls: Palette, Button Layout, Creator Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {/* Palette Picker */}
            <div className="rounded-2xl bg-slate-900/55 border border-white/10 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Palette size={13} className="text-cyan-400" />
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
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    selectedPalette === null
                      ? 'bg-cyan-400/20 text-cyan-200 border-cyan-400/50'
                      : 'bg-white/5 text-slate-300 border-white/10'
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
                    className={`h-7 w-7 rounded-xl border transition-transform cursor-pointer ${
                      selectedPalette?.id === p.id
                        ? 'ring-2 ring-cyan-400 scale-110 border-white'
                        : 'border-white/20 hover:scale-105'
                    }`}
                    style={{ background: `linear-gradient(135deg, ${p.primary}, ${p.secondary})` }}
                  />
                ))}
              </div>
            </div>

            {/* Button Layout + Creator Name */}
            <div className="rounded-2xl bg-slate-900/55 border border-white/10 p-3 space-y-2.5">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                  <Layout size={13} className="text-violet-400" />
                  Control Layout
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {LAYOUT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setButtonLayout(opt.id)}
                      className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                        buttonLayout === opt.id
                          ? 'bg-violet-500/25 text-violet-200 border-violet-400/50'
                          : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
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
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-300"
                >
                  <User size={12} className="text-emerald-400" />
                  Made For (Optional)
                </label>
                <input
                  id="creator-name-input"
                  type="text"
                  value={creatorName}
                  onChange={(e) => setCreatorName(e.target.value)}
                  placeholder="Your name..."
                  className="w-full rounded-xl bg-slate-950/70 border border-white/10 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/60"
                />
              </div>
            </div>
          </div>

          {/* Live Build Progress */}
          {building && progress && (
            <div className="rounded-2xl bg-slate-900/80 border border-cyan-400/30 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-cyan-200">{progress.label}</span>
                <span className="font-mono text-cyan-300">{Math.round(progress.progress * 100)}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 via-sky-400 to-violet-500 transition-all duration-200"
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
              className="rounded-2xl bg-rose-500/15 border border-rose-500/40 p-3.5 text-xs text-rose-100 space-y-2.5"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle size={16} className="shrink-0 text-rose-400 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-bold text-rose-200">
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
                    className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-100 font-semibold border border-white/15 transition cursor-pointer"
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
                      className="px-2.5 py-1.5 rounded-xl bg-cyan-400/20 hover:bg-cyan-400/30 text-cyan-200 font-semibold border border-cyan-400/40 transition cursor-pointer"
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
                      className="px-2.5 py-1.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 text-amber-200 font-semibold border border-amber-400/40 transition cursor-pointer"
                    >
                      Paste Free API Key
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="creator-fallback-offline-btn"
                    disabled={building}
                    onClick={() => executeSynthesis({ mode: 'builtin-smart' }, true)}
                    className="px-2.5 py-1.5 rounded-xl bg-violet-400/20 hover:bg-violet-400/30 text-violet-200 font-semibold border border-violet-400/40 transition cursor-pointer"
                  >
                    Build Offline Template ({offlineMatchLabel})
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
              className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-violet-500 text-slate-950 font-bold text-sm shadow-lg hover:brightness-110 disabled:opacity-60 transition inline-flex items-center gap-2 cursor-pointer"
            >
              <Sparkles size={16} />
              {building ? 'Synthesizing...' : 'Create & Launch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
