import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Code2,
  ExternalLink,
  Flag,
  History,
  Home,
  Send,
  Share2,
  Sliders,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type { BuildProgressEvent, ToyApp } from '../types/os';
import { buildSandboxedSrcDoc, createAppStorageAdapter, createHostBridgeHandler } from '../runtime';
import { isTrustedHostedStudioApp } from '../starters';
import { ToyIcon } from './HomeScreen';

const QUICK_EVOLVE_CHIPS = [
  { label: 'Light Mode', prompt: 'switch to light mode' },
  { label: 'Buttons Top', prompt: 'move buttons to top' },
  { label: 'Add Zen Mode', prompt: 'add Zen mode' },
  { label: '2× Speed', prompt: '2x speed' },
];

export interface ToyRunnerProps {
  app: ToyApp;
  hapticsEnabled: boolean;
  initialEvolveOpen?: boolean;
  onGoHome: () => void;
  onOpenCustomize: () => void;
  onOpenTimeMachine: () => void;
  onOpenInspector: () => void;
  onOpenReport: () => void;
  onCopyRemixLink: () => void;
  onEvolve: (
    prompt: string,
    onProgress: (ev: BuildProgressEvent) => void,
    signal?: AbortSignal,
  ) => Promise<{ ok: boolean; error?: string }>;
}

/** After this many blocked navigations the toy is stopped instead of reloaded again. */
const MAX_NAVIGATION_RESETS = 3;
const HALTED_SRC_DOC =
  '<!doctype html><meta charset="utf-8"><body style="margin:0;display:grid;place-items:center;height:100vh;background:#020617;color:#fda4af;font:14px system-ui,sans-serif;text-align:center;padding:24px">This toy was stopped because it kept trying to leave its sandbox.</body>';

export function ToyRunner({
  app,
  hapticsEnabled,
  initialEvolveOpen = false,
  onGoHome,
  onOpenCustomize,
  onOpenTimeMachine,
  onOpenInspector,
  onOpenReport,
  onCopyRemixLink,
  onEvolve,
}: ToyRunnerProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [evolveOpen, setEvolveOpen] = useState(initialEvolveOpen);
  const [evolvePrompt, setEvolvePrompt] = useState('');
  const [evolving, setEvolving] = useState(false);
  const [progress, setProgress] = useState<BuildProgressEvent | null>(null);
  const [evolveError, setEvolveError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [copiedRemix, setCopiedRemix] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [frameHalted, setFrameHalted] = useState(false);
  const loadCountRef = useRef(0);
  const loadedFrameRef = useRef<{ key: string; srcDoc: string } | null>(null);
  const navigationResetsRef = useRef(0);
  const evolveAbortRef = useRef<AbortController | null>(null);

  const isHostedStudio = isTrustedHostedStudioApp(app);
  const hostedStudioUrl = isHostedStudio ? app.hostedUrl : null;

  const activeVersion = useMemo(
    () => app.versions.find((v) => v.version === app.currentVersion) ?? app.versions[app.versions.length - 1],
    [app],
  );

  const builtSrcDoc = useMemo(
    () => (isHostedStudio ? '' : buildSandboxedSrcDoc(app, activeVersion)),
    [app, activeVersion, isHostedStudio],
  );
  const srcDoc = frameHalted ? HALTED_SRC_DOC : builtSrcDoc;
  const frameKey = `${app.id}-v${activeVersion?.version ?? app.currentVersion}-${app.updatedAt}-${iframeKey}`;

  useEffect(() => {
    setEvolveOpen(initialEvolveOpen);
  }, [initialEvolveOpen, app.id]);

  useEffect(() => {
    setRuntimeError(null);
    setFrameHalted(false);
    navigationResetsRef.current = 0;
  }, [app.id, app.currentVersion, app.updatedAt]);

  // Cancel an in-flight evolution when the runner closes or switches to another toy.
  useEffect(() => {
    setEvolving(false);
    setProgress(null);
    setEvolveError(null);
    return () => {
      evolveAbortRef.current?.abort();
      evolveAbortRef.current = null;
    };
  }, [app.id]);

  /**
   * A `srcdoc` document fires `load` exactly once. A second load for the same
   * frame and document means the toy navigated itself (e.g. `location.href = ...`
   * or a link), so remount the frame on the clean `srcdoc`.
   */
  const handleFrameLoad = () => {
    const loaded = loadedFrameRef.current;
    if (!loaded || loaded.key !== frameKey || loaded.srcDoc !== srcDoc) {
      loadedFrameRef.current = { key: frameKey, srcDoc };
      loadCountRef.current = 0;
    }
    loadCountRef.current += 1;
    if (loadCountRef.current <= 1) return;

    if (navigationResetsRef.current >= MAX_NAVIGATION_RESETS) {
      setFrameHalted(true);
      setRuntimeError('Toy stopped: it kept trying to navigate away from its sandbox.');
      return;
    }
    navigationResetsRef.current += 1;
    setIframeKey((k) => k + 1);
    setRuntimeError('Blocked unexpected navigation inside toy sandbox.');
  };

  useEffect(() => {
    let toastTimer: number | undefined;
    const handler = createHostBridgeHandler({
      appId: app.id,
      capabilities: app.capabilities,
      getTargetWindow: () => iframeRef.current?.contentWindow ?? null,
      storageAdapter: createAppStorageAdapter(app.id),
      onToast: (message) => {
        setToastMessage(message);
        if (toastTimer) window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(() => setToastMessage(null), 2600);
      },
      onHaptic: (style) => {
        if (!hapticsEnabled) return;
        try {
          navigator.vibrate?.(style === 'light' ? 10 : style === 'heavy' ? 30 : 18);
        } catch {
          // Vibration not available on all devices
        }
      },
      onRuntimeError: (err) => {
        setRuntimeError(err);
      },
    });

    window.addEventListener('message', handler);
    return () => {
      window.removeEventListener('message', handler);
      if (toastTimer) window.clearTimeout(toastTimer);
    };
  }, [app.id, app.capabilities, hapticsEnabled]);

  const runEvolution = async (text: string) => {
    const clean = text.trim();
    if (!clean || evolving) return;
    evolveAbortRef.current?.abort();
    const controller = new AbortController();
    evolveAbortRef.current = controller;
    const { signal } = controller;
    setEvolving(true);
    setEvolveError(null);
    setProgress({ stage: 'intake', label: 'Applying evolution...', progress: 0.1 });

    const result = await onEvolve(
      clean,
      (ev) => {
        if (!signal.aborted) setProgress(ev);
      },
      signal,
    );
    if (signal.aborted) return;
    evolveAbortRef.current = null;
    setEvolving(false);
    if (result.ok) {
      setEvolvePrompt('');
      setProgress(null);
      setEvolveOpen(false);
    } else {
      setEvolveError(result.error ?? 'Could not evolve this toy.');
    }
  };

  const handleCopy = () => {
    onCopyRemixLink();
    setCopiedRemix(true);
    window.setTimeout(() => setCopiedRemix(false), 1800);
  };

  return (
    <div
      data-testid="toy-runner"
      className="fixed inset-0 z-30 flex flex-col bg-slate-950 text-slate-100 overflow-hidden"
    >
      {/* Top OS Runner Toolbar */}
      <header className="pt-safe px-2 sm:px-3.5 pb-2 bg-slate-950/92 border-b border-white/10 shrink-0">
        <div className="flex items-center justify-between gap-1.5 sm:gap-2">
          {/* Left: Home + App Identity */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <button
              type="button"
              data-testid="runner-home-btn"
              onClick={onGoHome}
              title="Back to PocketPlay OS Home"
              aria-label="Back to Home"
              className="h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 flex items-center gap-1.5 text-xs font-semibold shrink-0 transition cursor-pointer"
            >
              <Home size={14} className="text-cyan-400" />
              <span className="hidden sm:inline">Home</span>
            </button>

            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <span
                className="h-6 w-6 sm:h-7 sm:w-7 rounded-lg flex items-center justify-center text-white shrink-0"
                style={{
                  background: `linear-gradient(135deg, ${app.customization.palette.primary}, ${app.customization.palette.secondary})`,
                }}
              >
                <ToyIcon icon={app.customization.icon} size={14} />
              </span>
              <span className="text-xs sm:text-sm font-bold truncate">{app.customization.title}</span>
              {isHostedStudio ? (
                <span className="px-1.5 py-0.5 rounded-full bg-cyan-400/15 text-cyan-200 border border-cyan-400/30 text-[10px] font-bold shrink-0">
                  {app.badgeLabel ?? 'Live Studio'}
                </span>
              ) : (
                <span className="px-1.5 py-0.5 rounded-md bg-cyan-400/15 text-cyan-300 border border-cyan-400/30 font-mono text-[10px] font-bold shrink-0">
                  v{app.currentVersion}
                </span>
              )}
              {!app.isStarter && (
                <span
                  data-testid="badge-ai-made"
                  className="px-1.5 py-0.5 rounded-full bg-violet-400/15 text-violet-200 border border-violet-400/30 text-[10px] font-semibold shrink-0"
                >
                  AI-Made
                </span>
              )}
            </div>
          </div>

          {/* Right: Action Controls */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {isHostedStudio && hostedStudioUrl ? (
              <>
                <a
                  href={hostedStudioUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="hosted-open-tab-link"
                  className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl bg-gradient-to-r from-cyan-400/20 to-violet-500/20 hover:from-cyan-400/30 hover:to-violet-500/30 border border-cyan-400/40 text-cyan-200 flex items-center gap-1.5 text-xs font-semibold transition"
                >
                  <ExternalLink size={13} />
                  <span>Open Full Tab ↗</span>
                </a>
                <button
                  type="button"
                  data-testid="runner-report-btn"
                  onClick={onOpenReport}
                  title="Report content or bug"
                  aria-label="Report"
                  className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-white/8 hover:bg-rose-500/20 border border-white/10 flex items-center justify-center text-slate-300 hover:text-rose-300 transition cursor-pointer"
                >
                  <Flag size={14} />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  data-testid="runner-customize-btn"
                  onClick={onOpenCustomize}
                  disabled={evolving}
                  title={evolving ? 'Wait for the evolution to finish' : 'Customize theme, layout & modes'}
                  aria-label="Customize"
                  className="h-8 sm:h-9 px-1.5 sm:px-2.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 flex items-center gap-1.5 text-xs font-semibold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Sliders size={14} className="text-violet-300" />
                  <span className="hidden md:inline">Customize</span>
                </button>

                <button
                  type="button"
                  data-testid="runner-evolve-btn"
                  onClick={() => setEvolveOpen((prev) => !prev)}
                  title="Evolve this toy with natural language"
                  aria-label="Evolve"
                  className={`h-8 sm:h-9 px-1.5 sm:px-2.5 rounded-xl border flex items-center gap-1.5 text-xs font-semibold transition cursor-pointer ${
                    evolveOpen
                      ? 'bg-gradient-to-r from-cyan-400 to-violet-500 text-slate-950 border-transparent shadow'
                      : 'bg-white/8 hover:bg-white/15 text-slate-100 border-white/10'
                  }`}
                >
                  <Wand2 size={14} className={evolveOpen ? 'text-slate-950' : 'text-amber-300'} />
                  <span className="hidden sm:inline">Evolve</span>
                </button>

                <button
                  type="button"
                  data-testid="runner-timemachine-btn"
                  onClick={onOpenTimeMachine}
                  disabled={evolving}
                  title={evolving ? 'Wait for the evolution to finish' : 'Time Machine version history'}
                  aria-label="Time Machine"
                  className="h-8 sm:h-9 px-1.5 sm:px-2.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 flex items-center gap-1.5 text-xs font-semibold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <History size={14} className="text-emerald-300" />
                  <span className="hidden lg:inline">History</span>
                </button>

                <button
                  type="button"
                  data-testid="runner-inspector-btn"
                  onClick={onOpenInspector}
                  title="Inspect source, skills & export"
                  aria-label="Inspector"
                  className="h-8 w-8 sm:h-9 sm:w-auto sm:px-2.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 flex items-center justify-center gap-1.5 text-xs font-semibold transition cursor-pointer"
                >
                  <Code2 size={14} className="text-sky-300" />
                  <span className="hidden lg:inline">Inspect</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopy}
                  title="Copy #remix share URL"
                  aria-label="Copy Remix Link"
                  className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 flex items-center justify-center transition cursor-pointer"
                >
                  {copiedRemix ? <Check size={14} className="text-emerald-400" /> : <Share2 size={14} className="text-cyan-300" />}
                </button>

                <button
                  type="button"
                  data-testid="runner-report-btn"
                  onClick={onOpenReport}
                  title="Report content or bug"
                  aria-label="Report"
                  className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-white/8 hover:bg-rose-500/20 border border-white/10 flex items-center justify-center text-slate-300 hover:text-rose-300 transition cursor-pointer"
                >
                  <Flag size={14} />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Toggleable Inline Evolve Drawer (sandboxed toys only) */}
        {!isHostedStudio && evolveOpen && (
          <div className="mt-2.5 rounded-2xl bg-slate-900/95 border border-cyan-400/30 p-3 space-y-2.5 shadow-xl">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runEvolution(evolvePrompt);
              }}
              className="flex items-center gap-2"
            >
              <Sparkles size={15} className="text-cyan-400 shrink-0" />
              <input
                type="text"
                data-testid="evolve-prompt-input"
                value={evolvePrompt}
                onChange={(e) => {
                  setEvolvePrompt(e.target.value);
                  setEvolveError(null);
                }}
                placeholder='Ask for any tweak: "Light Mode", "Buttons Top", "Add Zen Mode", "Made for Alex"...'
                className="flex-1 bg-slate-950/80 border border-white/10 focus:border-cyan-400/60 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 outline-none"
              />
              <button
                type="submit"
                data-testid="evolve-submit-btn"
                disabled={evolving || !evolvePrompt.trim()}
                className="h-9 px-3.5 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
              >
                <Send size={13} />
                {evolving ? 'Evolving...' : 'Evolve'}
              </button>
            </form>

            {/* Quick 1-Tap Evolution Chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
                Quick tweaks:
              </span>
              {QUICK_EVOLVE_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  disabled={evolving}
                  onClick={() => void runEvolution(chip.prompt)}
                  className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-white/8 hover:bg-cyan-400/20 text-slate-200 hover:text-cyan-200 border border-white/10 transition cursor-pointer disabled:opacity-50"
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {evolving && progress && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-cyan-200">
                  <span>{progress.label}</span>
                  <span className="font-mono">{Math.round(progress.progress * 100)}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all duration-150"
                    style={{ width: `${Math.max(10, Math.round(progress.progress * 100))}%` }}
                  />
                </div>
              </div>
            )}

            {evolveError && (
              <div className="text-xs text-rose-300 flex items-center gap-1.5">
                <AlertTriangle size={13} className="shrink-0" />
                <span>{evolveError}</span>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Runtime Error Banner */}
      {runtimeError && (
        <div
          role="alert"
          className="px-3.5 py-2 bg-rose-950/90 border-b border-rose-500/40 text-xs text-rose-100 flex items-center justify-between gap-2 shrink-0"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle size={15} className="text-rose-400 shrink-0" />
            <span className="truncate font-mono">{runtimeError}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenInspector}
              className="px-2 py-1 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 font-semibold cursor-pointer"
            >
              Inspect
            </button>
            <button
              type="button"
              onClick={() => setRuntimeError(null)}
              aria-label="Dismiss runtime error"
              className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Sandboxed Mini-App Viewport or Trusted Flagship Studio Frame */}
      <div className="relative flex-1 min-h-0 w-full bg-slate-950">
        {isHostedStudio && hostedStudioUrl ? (
          <iframe
            ref={iframeRef}
            key={`studio-${app.id}-${iframeKey}`}
            data-testid="toy-runner-iframe"
            data-hosted-studio="true"
            title={app.customization.title}
            src={hostedStudioUrl}
            allow="fullscreen; accelerometer; autoplay"
            className="w-full h-full border-0 block bg-slate-950"
          />
        ) : (
          <iframe
            ref={iframeRef}
            key={frameKey}
            data-testid="toy-runner-iframe"
            title={app.customization.title}
            sandbox="allow-scripts allow-forms allow-pointer-lock"
            srcDoc={srcDoc}
            onLoad={handleFrameLoad}
            className="w-full h-full border-0 block bg-slate-950"
          />
        )}

        {/* Host Bridge Toast Overlay */}
        {toastMessage && (
          <div
            role="status"
            className="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 max-w-[85%] px-4 py-2 rounded-full os-glass-strong text-xs font-semibold text-slate-100 shadow-2xl border border-cyan-400/35"
          >
            {toastMessage}
          </div>
        )}
      </div>
    </div>
  );
}
