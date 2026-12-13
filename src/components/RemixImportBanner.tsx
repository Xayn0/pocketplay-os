import { Play, Sparkles, X } from 'lucide-react';
import type { ToyApp } from '../types/os';
import { ToyIcon } from './home/ToyIcon';

export interface RemixImportBannerProps {
  remixApp: ToyApp;
  onPlayAndSave: () => void;
  onDismiss: () => void;
}

export function RemixImportBanner({ remixApp, onPlayAndSave, onDismiss }: RemixImportBannerProps) {
  const score = remixApp.versions[0]?.verificationScore ?? 100;

  return (
    <div
      data-testid="remix-import-banner"
      className="rounded-lg bg-[#1c1d22] border border-[#343846] px-3.5 py-2.5 shadow-lg flex flex-wrap items-center justify-between gap-3 text-slate-100"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="h-9 w-9 rounded-lg bg-[#252730] border border-white/8 flex items-center justify-center text-[#ff6d5a] shrink-0">
          <ToyIcon icon={remixApp.customization.icon} size={18} />
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
            <Sparkles size={12} className="text-[#ff6d5a]" />
            <span>Shared Remix Ready</span>
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 text-[10px] font-mono">
              {score}/100
            </span>
          </div>
          <div className="text-sm font-semibold truncate">{remixApp.customization.title}</div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onPlayAndSave}
          className="px-3.5 py-1.5 rounded-md bg-[#ff6d5a] hover:bg-[#f05a46] text-white font-semibold text-xs inline-flex items-center gap-1.5 transition cursor-pointer"
        >
          <Play size={13} />
          Play &amp; Save
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss shared remix"
          className="h-8 w-8 rounded-md bg-[#23252d] hover:bg-[#2d303a] border border-white/8 flex items-center justify-center transition cursor-pointer"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
