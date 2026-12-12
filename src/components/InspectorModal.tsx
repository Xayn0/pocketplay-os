import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FileCode2,
  FileJson,
  Share2,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { ToyApp } from '../types/os';
import { SKILL_REGISTRY } from '../engine';
import {
  computeAppFootprintBytes,
  encodeRemixUrl,
  exportOsAppJson,
  exportStandaloneHtml,
  verifyAndRepairToy,
} from '../runtime';
import { formatBytes } from './HomeScreen';

function isNativeApp(): boolean {
  const { Capacitor } = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } };
  return Capacitor?.isNativePlatform?.() === true;
}

export interface InspectorModalProps {
  app: ToyApp;
  onClose: () => void;
  onNotify: (message: string) => void;
}

export function InspectorModal({ app, onClose, onNotify }: InspectorModalProps) {
  const [copiedHtml, setCopiedHtml] = useState(false);
  const [copiedRemix, setCopiedRemix] = useState(false);

  const activeVersion = useMemo(
    () => app.versions.find((v) => v.version === app.currentVersion) ?? app.versions[app.versions.length - 1],
    [app],
  );

  const verification = useMemo(
    () =>
      verifyAndRepairToy(activeVersion?.html ?? '', {
        title: app.customization.title,
        prompt: activeVersion?.prompt,
      }),
    [activeVersion, app.customization.title],
  );

  const footprint = useMemo(() => computeAppFootprintBytes(app), [app]);

  const copyText = async (text: string, onDone: () => void, label: string) => {
    try {
      await navigator.clipboard?.writeText(text);
    } catch {
      // Fallback when clipboard API is unavailable in headless/insecure contexts
    }
    onDone();
    onNotify(label);
  };

  /** The Android WebView silently drops `<a download>`, so the APK shares or copies instead. */
  const exportOnNative = async (filename: string, content: string, mime: string) => {
    try {
      const file = new File([content], filename, { type: mime });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: filename });
        onNotify(`Shared ${filename}`);
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        onNotify('Share cancelled');
        return;
      }
      // Fall through to the clipboard when the share sheet fails.
    }
    try {
      await navigator.clipboard.writeText(content);
      onNotify(`File downloads aren't available in the app, so ${filename} was copied to the clipboard instead.`);
    } catch {
      onNotify(`Couldn't export ${filename} here. Open PocketPlay OS in a browser to download it.`);
    }
  };

  const triggerDownload = (filename: string, content: string, mime: string) => {
    if (isNativeApp()) {
      void exportOnNative(filename, content, mime);
      return;
    }
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Revoking synchronously can cancel the download before the browser reads the blob.
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    onNotify(`Download started: ${filename}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-md p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Toy Inspector and Export"
    >
      <div
        data-testid="inspector-modal"
        className="w-full sm:max-w-2xl max-h-[90vh] rounded-t-3xl sm:rounded-3xl os-glass-strong text-slate-100 shadow-2xl flex flex-col overflow-hidden border border-white/15"
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-2xl bg-sky-400/20 border border-sky-400/35 text-sky-300 flex items-center justify-center">
              <Code2 size={19} />
            </span>
            <div>
              <h2 className="text-base font-bold leading-tight">Inspector & Export</h2>
              <p className="text-xs text-slate-400">
                {app.customization.title} v{app.currentVersion} · {formatBytes(footprint)} total vault footprint
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Inspector"
            className="h-9 w-9 rounded-xl bg-white/5 hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 os-scroll">
          {/* Quick Export Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                const url = encodeRemixUrl(app);
                void copyText(
                  url,
                  () => {
                    setCopiedRemix(true);
                    window.setTimeout(() => setCopiedRemix(false), 1800);
                  },
                  'Copied #remix share link!',
                );
              }}
              className="px-3 py-2.5 rounded-xl bg-cyan-400/15 hover:bg-cyan-400/25 border border-cyan-400/35 text-cyan-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copiedRemix ? <Check size={14} /> : <Share2 size={14} />}
              Copy #remix Link
            </button>

            <button
              type="button"
              onClick={() =>
                triggerDownload(`${app.slug}.osapp.json`, exportOsAppJson(app), 'application/json')
              }
              className="px-3 py-2.5 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/35 text-violet-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <FileJson size={14} />
              Download .osapp.json
            </button>

            <button
              type="button"
              onClick={() =>
                triggerDownload(`${app.slug}.html`, exportStandaloneHtml(app), 'text/html;charset=utf-8')
              }
              className="px-3 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download size={14} />
              Standalone .html
            </button>
          </div>

          {/* Live Security & Sandbox Verification Report */}
          <div className="rounded-2xl bg-slate-900/70 border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold">
                {verification.report.passed ? (
                  <ShieldCheck size={16} className="text-emerald-400" />
                ) : (
                  <ShieldAlert size={16} className="text-rose-400" />
                )}
                <span>Live Sandbox Verifier</span>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold ${
                  verification.report.passed
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                Score {verification.report.score}/100
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {verification.report.checks.map((chk) => (
                <div
                  key={chk.name}
                  className="rounded-xl bg-slate-950/70 border border-white/8 px-2.5 py-2 flex items-start gap-2"
                >
                  <CheckCircle2
                    size={14}
                    className={`shrink-0 mt-0.5 ${chk.passed ? 'text-emerald-400' : 'text-rose-400'}`}
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold">{chk.name}</div>
                    <div className="text-[10px] text-slate-400">{chk.detail}</div>
                  </div>
                </div>
              ))}
            </div>

            {verification.report.warnings.length > 0 && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 p-2.5 text-[11px] text-amber-200 space-y-1">
                {verification.report.warnings.map((w, i) => (
                  <div key={i}>• {w}</div>
                ))}
              </div>
            )}
          </div>

          {/* Skills & Capabilities */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl bg-slate-900/60 border border-white/10 p-3 space-y-2">
              <div className="text-xs font-bold text-slate-300">Injected Curated Skills</div>
              <div className="flex flex-wrap gap-1.5">
                {(activeVersion?.skillsUsed ?? []).map((id) => (
                  <span
                    key={id}
                    className="px-2 py-0.5 rounded-lg bg-cyan-400/15 text-cyan-200 border border-cyan-400/25 text-[11px] font-semibold"
                  >
                    {SKILL_REGISTRY[id]?.name ?? id}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-slate-900/60 border border-white/10 p-3 space-y-2">
              <div className="text-xs font-bold text-slate-300">Sandbox Capabilities</div>
              <div className="flex flex-wrap gap-1.5">
                {(Object.entries(app.capabilities) as Array<[string, boolean]>).map(([cap, enabled]) => (
                  <span
                    key={cap}
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-semibold border ${
                      enabled
                        ? 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30'
                        : 'bg-white/5 text-slate-500 border-white/10'
                    }`}
                  >
                    {cap}: {enabled ? 'on' : 'off'}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* HTML Source Viewer */}
          <div className="rounded-2xl bg-slate-950/90 border border-white/10 overflow-hidden">
            <div className="px-3.5 py-2 border-b border-white/10 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                <FileCode2 size={14} className="text-sky-400" />
                HTML Source ({formatBytes(activeVersion?.sizeBytes ?? 0)})
              </span>
              <button
                type="button"
                onClick={() =>
                  void copyText(
                    activeVersion?.html ?? '',
                    () => {
                      setCopiedHtml(true);
                      window.setTimeout(() => setCopiedHtml(false), 1800);
                    },
                    'Copied HTML source!',
                  )
                }
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedHtml ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                {copiedHtml ? 'Copied' : 'Copy HTML'}
              </button>
            </div>
            <pre className="p-3.5 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-60 os-scroll whitespace-pre-wrap break-all">
              {(activeVersion?.html ?? '').slice(0, 12000)}
              {(activeVersion?.html.length ?? 0) > 12000 ? '\n/* ... truncated in preview; export to view full source ... */' : ''}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
