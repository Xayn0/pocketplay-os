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
import { describeHtmlOrigin, HTML_ORIGIN_LABEL, type HtmlOrigin } from '../engine';
import { buildSandboxedSrcDoc, createAppStorageAdapter, createHostBridgeHandler } from '../runtime';
import { isTrustedHostedStudioApp } from '../starters';
import { ToyIcon } from './home/ToyIcon';

const ORIGIN_TITLE: Record<HtmlOrigin, string> = {
  ai: 'This version was written by a language model',
  template: 'Built offline from a built-in template',
  custom: 'Imported or custom HTML',
};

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
  '<!doctype html><meta charset="utf-8"><body style="margin:0;display:grid;place-items:center;height:100vh;background:#141519;color:#fda4af;font:14px system-ui,sans-serif;text-align:center;padding:24px">This app was stopped because it kept trying to leave its sandbox.</body>';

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

  const activeOrigin = describeHtmlOrigin(activeVersion?.html ?? '');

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

  useEffect(() => {
    setEvolving(false);
    setProgress(null);
    setEvolveError(null);
    return () => {
      evolveAbortRef.current?.abort();
      evolveAbortRef.current = null;
    };
  }, [app.id]);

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
      setEvolveError(result.error ?? 'Could not evolve this app.');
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
      className="fixed inset-0 z-30 flex flex-col bg-[#141519] text-slate-100 overflow-hidden"
    >
      {/* Top Workspace Toolbar */}
      <header className="pt-safe px-2 sm:px-4 pb-2 bg-[#18191e] border-b border-[#2b2e38] shrink-0">
        <div className="flex items-center justify-between gap-2">
          {/* Left: Back + Readable App Title */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
            <button
              type="button"
              data-testid="runner-home-btn"
              onClick={onGoHome}
              title="Back to PocketPlay Workspace"
              aria-label="Back to Home"
              className="h-8 px-2 sm:px-2.5 rounded-md bg-[#23252d] hover:bg-[#2d303a] border border-white/8 flex items-center gap-1.5 text-xs font-medium shrink-0 transition cursor-pointer"
            >
              <Home size={13} className="text-[#ff6d5a]" />
              <span className="hidden sm:inline">Home</span>
            </button>

            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <span className="h-6 w-6 rounded-md bg-[#23252d] border border-white/8 flex items-center justify-center text-[#ff6d5a] shrink-0">
                <ToyIcon icon={app.customization.icon} size={13} />
              </span>
              <span className="text-xs sm:text-sm font-semibold truncate">{app.customization.title}</span>
              {isHostedStudio ? (
                <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-[#23252d] text-slate-300 border border-white/10 text-[10px] font-medium shrink-0">
                  {app.badgeLabel ?? 'Live Studio'}
                </span>
              ) : (
                <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-[#23252d] text-slate-300 border border-white/10 font-mono text-[10px] font-medium shrink-0">
                  v{app.currentVersion}
                </span>
              )}
              {!app.isStarter && (
                <span
                  data-testid={`badge-${activeOrigin}`}
                  title={ORIGIN_TITLE[activeOrigin]}
                  className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-[#ff6d5a]/12 text-[#ff8a7a] border border-[#ff6d5a]/25 text-[10px] font-medium shrink-0"
                >
                  {HTML_ORIGIN_LABEL[activeOrigin]}
                </span>
              )}
            </div>
          </div>

          {/* Right: Action Controls */}
          <div className="flex items-center gap-1 shrink-0">
            {isHostedStudio && hostedStudioUrl ? (
              <>
                <a
                  href={hostedStudioUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="hosted-open-tab-link"
                  className="h-8 px-2.5 sm:px-3 rounded-md bg-[#23252d] hover:bg-[#2d303a] border border-white/10 text-slate-100 flex items-center gap-1.5 text-xs font-medium transition"
                >
                  <ExternalLink size={13} className="text-[#ff6d5a]" />
                  <span>Open Full Tab ↗</span>
                </a>
                <button
                  type="button"
                  data-testid="runner-report-btn"
                  onClick={onOpenReport}
                  title="Report content or bug"
                  aria-label="Report"
                  className="h-8 w-8 rounded-md bg-[#23252d] hover:bg-rose-500/15 border border-white/8 flex items-center justify-center text-slate-400 hover:text-rose-300 transition cursor-pointer"
                >
                  <Flag size={13} />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  data-testid="runner-customize-btn"
                  onClick={onOpenCustomize}
                  disabled={evolving}
                  title={evolving ? 'Wait for the evolution to finish' : 'Customize title, palette & layout'}
                  aria-label="Customize"
                  className="h-8 w-8 md:w-auto md:px-2.5 rounded-md bg-[#23252d] hover:bg-[#2d303a] border border-white/8 flex items-center justify-center gap-1.5 text-xs font-medium transition cursor-pointer disabled:opacity-50"
                >
                  <Sliders size={13} className="text-slate-300" />
                  <span className="hidden md:inline">Customize</span>
                </button>

                <button
                  type="button"
                  data-testid="runner-evolve-btn"
                  onClick={() => setEvolveOpen((prev) => !prev)}
                  title="Evolve this app with natural language"
                  aria-label="Evolve"
                  className={`h-8 w-8 sm:w-auto sm:px-2.5 rounded-md border flex items-center justify-center gap-1.5 text-xs font-medium transition cursor-pointer ${
                    evolveOpen
                      ? 'bg-[#ff6d5a] text-white border-[#ff6d5a]'
                      : 'bg-[#23252d] hover:bg-[#2d303a] text-slate-200 border-white/8'
                  }`}
                >
                  <Wand2 size={13} className={evolveOpen ? 'text-white' : 'text-[#ff6d5a]'} />
                  <span className="hidden sm:inline">Evolve</span>
                </button>

                <button
                  type="button"
                  data-testid="runner-timemachine-btn"
                  onClick={onOpenTimeMachine}
                  disabled={evolving}
                  title={evolving ? 'Wait for the evolution to finish' : 'Time Machine version history'}
                  aria-label="Time Machine"
                  className="h-8 w-8 lg:w-auto lg:px-2.5 rounded-md bg-[#23252d] hover:bg-[#2d303a] border border-white/8 flex items-center justify-center gap-1.5 text-xs font-medium transition cursor-pointer disabled:opacity-50"
                >
                  <History size={13} className="text-emerald-400" />
                  <span className="hidden lg:inline">History</span>
                </button>

                <button
                  type="button"
                  data-testid="runner-inspector-btn"
                  onClick={onOpenInspector}
                  title="Inspect source, skills & export"
                  aria-label="Inspector"
                  className="h-8 w-8 lg:w-auto lg:px-2.5 rounded-md bg-[#23252d] hover:bg-[#2d303a] border border-white/8 flex items-center justify-center gap-1.5 text-xs font-medium transition cursor-pointer"
                >
                  <Code2 size={13} className="text-sky-400" />
                  <span className="hidden lg:inline">Inspect</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopy}
                  title="Copy #remix share URL"
                  aria-label="Copy Remix Link"
                  className="h-8 w-8 rounded-md bg-[#23252d] hover:bg-[#2d303a] border border-white/8 flex items-center justify-center transition cursor-pointer"
                >
                  {copiedRemix ? <Check size={13} className="text-emerald-400" /> : <Share2 size={13} className="text-slate-300" />}
                </button>

                <button
                  type="button"
                  data-testid="runner-report-btn"
                  onClick={onOpenReport}
                  title="Report content or bug"
                  aria-label="Report"
                  className="h-8 w-8 rounded-md bg-[#23252d] hover:bg-rose-500/15 border border-white/8 flex items-center justify-center text-slate-400 hover:text-rose-300 transition cursor-pointer"
                >
                  <Flag size={13} />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Inline Evolve Drawer */}
        {!isHostedStudio && evolveOpen && (
          <div className="mt-2.5 rounded-lg bg-[#1e2027] border border-[#2f333f] p-3 space-y-2.5 shadow-xl">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runEvolution(evolvePrompt);
              }}
              className="flex items-center gap-2"
            >
              <Sparkles size={14} className="text-[#ff6d5a] shrink-0" />
              <input
                type="text"
                data-testid="evolve-prompt-input"
                value={evolvePrompt}
                onChange={(e) => {
                  setEvolvePrompt(e.target.value);
                  setEvolveError(null);
                }}
                placeholder='Ask for any tweak: "Light Mode", "Buttons Top", "Add Zen Mode"...'
                className="flex-1 bg-[#141519] border border-[#2f323e] focus:border-[#ff6d5a]/70 rounded-md px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 outline-none"
              />
              <button
                type="submit"
                data-testid="evolve-submit-btn"
                disabled={evolving || !evolvePrompt.trim()}
                className="h-8 px-3 rounded-md bg-[#ff6d5a] hover:bg-[#f05a46] text-white font-semibold text-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
              >
                <Send size={12} />
                {evolving ? 'Evolving...' : 'Evolve'}
              </button>
            </form>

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
                  className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#252730] hover:bg-[#2f323e] text-slate-200 border border-[#323642] transition cursor-pointer disabled:opacity-50"
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {evolving && progress && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-slate-200">
                  <span>{progress.label}</span>
                  <span className="font-mono text-[#ff8a7a]">{Math.round(progress.progress * 100)}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#141519] overflow-hidden">
                  <div
                    className="h-full bg-[#ff6d5a] transition-all duration-150"
                    style={{ width: `${Math.max(10, Math.round(progress.progress * 100))}%` }}
                  />
                </div>
              </div>
            )}

            {evolveError && (
              <div className="text-xs text-rose-300 flex items-start gap-1.5">
                <AlertTriangle size={13} className="shrink-0 mt-0.5 text-rose-400" />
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
            <AlertTriangle size={14} className="text-rose-400 shrink-0" />
            <span className="truncate font-mono">{runtimeError}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenInspector}
              className="px-2 py-1 rounded bg-rose-500/25 hover:bg-rose-500/40 font-medium cursor-pointer"
            >
              Inspect
            </button>
            <button
              type="button"
              onClick={() => setRuntimeError(null)}
              aria-label="Dismiss runtime error"
              className="p-1 rounded hover:bg-white/10 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Sandboxed Viewport or Trusted Hosted Studio */}
      <div className="relative flex-1 min-h-0 w-full bg-[#141519]">
        {isHostedStudio && hostedStudioUrl ? (
          <iframe
            ref={iframeRef}
            key={`studio-${app.id}-${iframeKey}`}
            data-testid="toy-runner-iframe"
            data-hosted-studio="true"
            title={app.customization.title}
            src={hostedStudioUrl}
            allow="fullscreen; accelerometer; autoplay"
            className="w-full h-full border-0 block bg-[#141519]"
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
            className="w-full h-full border-0 block bg-[#141519]"
          />
        )}

        {/* Host Bridge Toast Overlay */}
        {toastMessage && (
          <div
            role="status"
            className="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 max-w-[85%] px-3.5 py-2 rounded-lg bg-[#22242c] border border-[#383c4a] text-xs font-medium text-slate-100 shadow-xl"
          >
            {toastMessage}
          </div>
        )}
      </div>
    </div>
  );
}
