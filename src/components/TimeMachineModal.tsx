import { CheckCircle2, Clock, History, RotateCcw, ShieldCheck, X } from 'lucide-react';
import type { ToyApp } from '../types/os';
import { SKILL_REGISTRY } from '../engine';
import { formatBytes } from './HomeScreen';

export interface TimeMachineModalProps {
  app: ToyApp;
  onClose: () => void;
  onRestoreVersion: (versionNumber: number) => void;
}

export function TimeMachineModal({ app, onClose, onRestoreVersion }: TimeMachineModalProps) {
  const orderedVersions = [...app.versions].sort((a, b) => b.version - a.version);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Time Machine Version History"
    >
      <div
        data-testid="timemachine-modal"
        className="w-full sm:max-w-xl max-h-[88vh] rounded-t-2xl sm:rounded-xl bg-[#1a1b20] border border-[#2f323e] text-slate-100 shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-[#2b2e38] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="h-8 w-8 rounded-lg bg-[#23252d] border border-[#323642] text-emerald-400 flex items-center justify-center">
              <History size={16} />
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-semibold leading-tight">Version History</h2>
              <p className="text-xs text-slate-400">
                {app.customization.title} · {app.versions.length}{' '}
                {app.versions.length === 1 ? 'snapshot' : 'snapshots'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Time Machine"
            className="h-8 w-8 rounded-md bg-[#23252d] hover:bg-[#2d303a] border border-white/8 flex items-center justify-center cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2.5 os-scroll">
          {orderedVersions.map((v) => {
            const isActive = v.version === app.currentVersion;
            return (
              <div
                key={v.version}
                data-testid={`timemachine-version-${v.version}`}
                role="button"
                tabIndex={0}
                onClick={() => onRestoreVersion(v.version)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onRestoreVersion(v.version);
                  }
                }}
                className={`w-full rounded-lg p-3.5 border text-left transition cursor-pointer ${
                  isActive
                    ? 'bg-emerald-500/8 border-emerald-500/40'
                    : 'bg-[#22242c] border-[#2e323d] hover:bg-[#282b35] hover:border-[#424656]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded bg-[#141519] border border-white/10 font-mono text-xs font-semibold text-slate-100">
                      v{v.version}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Clock size={11} />
                      {new Date(v.timestamp).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
                      <ShieldCheck size={11} />
                      {v.verificationScore}/100
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">{formatBytes(v.sizeBytes)}</span>
                  </div>

                  {isActive ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 text-[11px] font-medium shrink-0">
                      <CheckCircle2 size={11} />
                      Active
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRestoreVersion(v.version);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#2d303c] hover:bg-[#383c4b] text-slate-100 border border-white/10 text-[11px] font-medium shrink-0 cursor-pointer"
                    >
                      <RotateCcw size={11} className="text-[#ff6d5a]" />
                      Restore
                    </button>
                  )}
                </div>

                <p className="mt-2 text-xs font-medium text-slate-200">{v.changelog}</p>
                {v.prompt && (
                  <p className="mt-1 text-[11px] text-slate-400 line-clamp-2">Prompt: &ldquo;{v.prompt}&rdquo;</p>
                )}

                {v.skillsUsed.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {v.skillsUsed.map((skillId) => (
                      <span
                        key={skillId}
                        className="px-2 py-0.5 rounded bg-[#191a20] border border-white/8 text-[10px] text-slate-300"
                      >
                        {SKILL_REGISTRY[skillId]?.name ?? skillId}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
