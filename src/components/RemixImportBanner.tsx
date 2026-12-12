import { Play, Sparkles, X } from 'lucide-react';
import type { ToyApp } from '../types/os';
import { ToyIcon } from './HomeScreen';

export interface RemixImportBannerProps {
  remixApp: ToyApp;
  onPlayAndSave: () => void;
  onDismiss: () => void;
}

export function RemixImportBanner({ remixApp, onPlayAndSave, onDismiss }: RemixImportBannerProps) {
  const { primary, secondary } = remixApp.customization.palette;
  const score = remixApp.versions[0]?.verificationScore ?? 100;

  return (
    <div
      data-testid="remix-import-banner"
      className="rounded-2xl os-glass-strong border border-cyan-400/40 px-3.5 py-2.5 shadow-xl flex flex-wrap items-center justify-between gap-3 text-slate-100"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span
          className="h-10 w-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-md"
          style={{ background: `linear-gradient(135deg, ${primary}, ${secondary})` }}
        >
          <ToyIcon icon={remixApp.customization.icon} size={20} />
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-300">
            <Sparkles size={13} />
            <span>Shared Remix Toy Ready</span>
            <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px]">
              Verified {score}/100
            </span>
          </div>
          <div className="text-sm font-bold truncate">{remixApp.customization.title}</div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onPlayAndSave}
          className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-500 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 shadow hover:brightness-110 transition cursor-pointer"
        >
          <Play size={14} />
          Play & Save
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss shared remix"
          className="h-8 w-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition cursor-pointer"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
}
