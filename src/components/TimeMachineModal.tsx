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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-md p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Time Machine Version History"
    >
      <div
        data-testid="timemachine-modal"
        className="w-full sm:max-w-xl max-h-[88vh] rounded-t-3xl sm:rounded-3xl os-glass-strong text-slate-100 shadow-2xl flex flex-col overflow-hidden border border-white/15"
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-2xl bg-emerald-400/20 border border-emerald-400/35 text-emerald-300 flex items-center justify-center">
              <History size={19} />
            </span>
            <div>
              <h2 className="text-base font-bold leading-tight">Time Machine</h2>
              <p className="text-xs text-slate-400">
                {app.customization.title} · {app.versions.length}{' '}
                {app.versions.length === 1 ? 'immutable snapshot' : 'immutable snapshots'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Time Machine"
            className="h-9 w-9 rounded-xl bg-white/5 hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <X size={18} />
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
                className={`w-full rounded-2xl p-3.5 border text-left transition cursor-pointer ${
                  isActive
                    ? 'bg-emerald-500/12 border-emerald-400/50 shadow-md shadow-emerald-500/10'
                    : 'bg-slate-900/65 border-white/10 hover:bg-white/10 hover:border-cyan-400/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-lg bg-slate-950/90 border border-white/15 font-mono text-xs font-bold text-cyan-300">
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
                    <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
                      <ShieldCheck size={11} />
                      {v.verificationScore}/100
                    </span>
                    <span className="text-[11px] text-slate-400">{formatBytes(v.sizeBytes)}</span>
                  </div>

                  {isActive ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-400/20 text-emerald-200 text-[11px] font-bold shrink-0">
                      <CheckCircle2 size={12} />
                      Active
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRestoreVersion(v.version);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-cyan-400/20 hover:bg-cyan-400/35 text-cyan-200 border border-cyan-400/35 text-[11px] font-bold shrink-0 cursor-pointer"
                    >
                      <RotateCcw size={11} />
                      Restore
                    </button>
                  )}
                </div>

                <p className="mt-2 text-xs font-semibold text-slate-100">{v.changelog}</p>
                {v.prompt && (
                  <p className="mt-1 text-[11px] text-slate-400 line-clamp-2">Prompt: “{v.prompt}”</p>
                )}

                {v.skillsUsed.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {v.skillsUsed.map((skillId) => (
                      <span
                        key={skillId}
                        className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[10px] text-slate-300"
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
