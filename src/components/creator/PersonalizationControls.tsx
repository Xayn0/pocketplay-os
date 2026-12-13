import {
  Layout,
  Palette,
  User,
} from 'lucide-react';
import { PRESET_PALETTES, type ButtonLayout, type ThemePalette } from '../../types/os';

const LAYOUT_OPTIONS: Array<{ id: ButtonLayout; label: string }> = [
  { id: 'bottom', label: 'Bottom' },
  { id: 'top', label: 'Top' },
  { id: 'floating-right', label: 'Floating Right' },
  { id: 'minimal', label: 'Minimal' },
];

export interface PersonalizationControlsProps {
  selectedPalette: ThemePalette | null;
  setSelectedPalette: (palette: ThemePalette | null) => void;
  buttonLayout: ButtonLayout;
  setButtonLayout: (layout: ButtonLayout) => void;
  creatorName: string;
  setCreatorName: (name: string) => void;
}

/** Palette, control layout and creator name for a new app. */
export function PersonalizationControls({
  selectedPalette,
  setSelectedPalette,
  buttonLayout,
  setButtonLayout,
  creatorName,
  setCreatorName,
}: PersonalizationControlsProps) {
  return (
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
  );
}
