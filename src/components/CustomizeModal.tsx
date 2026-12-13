import { useState } from 'react';
import { Check, Layout, Palette, Plus, Save, Sliders, Trash2, User, X } from 'lucide-react';
import {
  PRESET_PALETTES,
  type ButtonLayout,
  type ThemePalette,
  type ToyApp,
  type ToyCustomization,
} from '../types/os';
import { ToyIcon } from './home/ToyIcon';

const ICON_PRESETS = [
  'file-text',
  'grid',
  'wallet',
  'check-square',
  'calculator',
  'terminal',
  'calendar',
  'cloud',
  'gamepad',
  'orbit',
  'music',
  'bot',
  'palette',
  'timer',
  'book-open',
  'flame',
];

const LAYOUT_OPTIONS: Array<{ id: ButtonLayout; label: string; desc: string }> = [
  { id: 'bottom', label: 'Bottom', desc: 'Thumb bar at bottom' },
  { id: 'top', label: 'Top', desc: 'Header controls on top' },
  { id: 'floating-right', label: 'Side Rail', desc: 'Floating right buttons' },
  { id: 'minimal', label: 'Minimal', desc: 'Ultra-clean canvas' },
];

const QUICK_MODE_SUGGESTIONS = ['Zen', 'Turbo', 'Hard', 'Slow-Mo', 'Party', 'Night'];

export interface CustomizeModalProps {
  app: ToyApp;
  onClose: () => void;
  onSave: (customization: ToyCustomization) => void;
  onDelete: (app: ToyApp) => void;
}

export function CustomizeModal({ app, onClose, onSave, onDelete }: CustomizeModalProps) {
  const [title, setTitle] = useState(app.customization.title);
  const [subtitle, setSubtitle] = useState(app.customization.subtitle ?? '');
  const [icon, setIcon] = useState(app.customization.icon);
  const [palette, setPalette] = useState<ThemePalette>({ ...app.customization.palette });
  const [buttonLayout, setButtonLayout] = useState<ButtonLayout>(app.customization.buttonLayout);
  const [creatorName, setCreatorName] = useState(app.customization.creatorName ?? '');
  const [customModes, setCustomModes] = useState<string[]>([...app.customization.customModes]);
  const [newMode, setNewMode] = useState('');

  const addMode = (label: string) => {
    const clean = label.trim().slice(0, 28);
    if (!clean) return;
    if (customModes.some((m) => m.toLowerCase() === clean.toLowerCase())) return;
    setCustomModes((prev) => [...prev, clean]);
    setNewMode('');
  };

  const removeMode = (label: string) => {
    setCustomModes((prev) => prev.filter((m) => m !== label));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: ToyCustomization = {
      title: title.trim() || app.customization.title,
      ...(subtitle.trim() ? { subtitle: subtitle.trim() } : {}),
      icon: icon.trim() || app.customization.icon,
      badgeColor: palette.primary,
      palette,
      buttonLayout,
      ...(creatorName.trim() ? { creatorName: creatorName.trim() } : {}),
      customModes,
    };
    onSave(next);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Customize Toy"
    >
      <div
        data-testid="customize-modal"
        className="w-full sm:max-w-xl max-h-[92vh] rounded-t-2xl sm:rounded-xl bg-[#1a1b20] border border-[#2f323e] text-slate-100 shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-[#2b2e38] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="h-8 w-8 rounded-lg bg-[#23252d] border border-[#323642] text-[#ff6d5a] flex items-center justify-center">
              <ToyIcon icon={icon} size={17} />
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-semibold leading-tight">Customize App</h2>
              <p className="text-xs text-slate-400">
                Saves as v{app.currentVersion + 1} with instant Time Machine rollback
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Customize"
            className="h-8 w-8 rounded-md bg-[#23252d] hover:bg-[#2d303a] border border-white/8 flex items-center justify-center cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4 os-scroll">
          {/* Title & Made For */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="cust-title" className="text-xs font-medium text-slate-300">
                App Title
              </label>
              <input
                id="cust-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-md bg-[#141519] border border-[#2f323e] px-3 py-2 text-xs sm:text-sm outline-none focus:border-[#ff6d5a]/70"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="cust-creator" className="text-xs font-medium text-slate-300 inline-flex items-center gap-1">
                <User size={12} className="text-slate-400" />
                Made For Badge
              </label>
              <input
                id="cust-creator"
                type="text"
                value={creatorName}
                onChange={(e) => setCreatorName(e.target.value)}
                placeholder="e.g. Xayn"
                className="w-full rounded-md bg-[#141519] border border-[#2f323e] px-3 py-2 text-xs sm:text-sm outline-none focus:border-[#ff6d5a]/70"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="cust-subtitle" className="text-xs font-medium text-slate-300">
              Subtitle
            </label>
            <input
              id="cust-subtitle"
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Short tagline..."
              className="w-full rounded-md bg-[#141519] border border-[#2f323e] px-3 py-2 text-xs sm:text-sm outline-none focus:border-[#ff6d5a]/70"
            />
          </div>

          {/* Icon Picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Sliders size={13} className="text-[#ff6d5a]" />
                App Icon
              </span>
              <input
                type="text"
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                aria-label="Custom icon emoji or name"
                className="w-28 rounded-md bg-[#141519] border border-[#2f323e] px-2 py-1 text-xs text-center outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ICON_PRESETS.map((presetIcon) => (
                <button
                  key={presetIcon}
                  type="button"
                  onClick={() => setIcon(presetIcon)}
                  className={`h-8 w-8 rounded-md flex items-center justify-center border transition cursor-pointer ${
                    icon === presetIcon
                      ? 'bg-[#ff6d5a]/15 border-[#ff6d5a] text-[#ff6d5a]'
                      : 'bg-[#22242c] border-[#2e323d] text-slate-300 hover:bg-[#2a2d38]'
                  }`}
                >
                  <ToyIcon icon={presetIcon} size={16} />
                </button>
              ))}
            </div>
          </div>

          {/* Theme Palette Picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Palette size={13} className="text-[#ff6d5a]" />
                Theme Palette
              </span>
              <span className="text-[11px] text-slate-400">
                {palette.name} ({palette.mode})
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {PRESET_PALETTES.map((p) => {
                const active = palette.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPalette({ ...p })}
                    className={`flex items-center gap-2 p-2 rounded-lg border text-left transition cursor-pointer ${
                      active
                        ? 'bg-[#ff6d5a]/10 border-[#ff6d5a]'
                        : 'bg-[#22242c] border-[#2e323d] hover:bg-[#2a2d38]'
                    }`}
                  >
                    <span
                      className="h-5 w-5 rounded shrink-0 border border-white/15"
                      style={{ background: p.primary }}
                    />
                    <span className="text-xs font-medium truncate flex-1">{p.name}</span>
                    {active && <Check size={12} className="text-[#ff6d5a] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Button Layout */}
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <Layout size={13} className="text-slate-400" />
              Button Placement
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {LAYOUT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setButtonLayout(opt.id)}
                  className={`p-2 rounded-lg border text-left transition cursor-pointer ${
                    buttonLayout === opt.id
                      ? 'bg-[#ff6d5a]/10 border-[#ff6d5a] text-slate-100'
                      : 'bg-[#22242c] border-[#2e323d] text-slate-300 hover:bg-[#2a2d38]'
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.label}</div>
                  <div className="text-[10px] text-slate-400">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Custom Modes */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-300">Custom Modes</div>
            <div className="flex flex-wrap gap-1.5">
              {customModes.map((mode) => (
                <span
                  key={mode}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[#22242c] text-slate-200 border border-[#323642]"
                >
                  {mode}
                  <button
                    type="button"
                    onClick={() => removeMode(mode)}
                    aria-label={`Remove ${mode} mode`}
                    className="hover:text-white cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
              {customModes.length === 0 && (
                <span className="text-xs text-slate-500">No custom modes yet — tap a suggestion below.</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newMode}
                onChange={(e) => setNewMode(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addMode(newMode);
                  }
                }}
                placeholder="Add mode (e.g. Boss Rush)..."
                className="flex-1 rounded-md bg-[#141519] border border-[#2f323e] px-3 py-1.5 text-xs outline-none focus:border-[#ff6d5a]/70"
              />
              <button
                type="button"
                onClick={() => addMode(newMode)}
                className="px-3 py-1.5 rounded-md bg-[#23252d] hover:bg-[#2d303a] border border-white/10 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus size={13} />
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_MODE_SUGGESTIONS.filter(
                (s) => !customModes.some((m) => m.toLowerCase() === s.toLowerCase()),
              ).map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => addMode(suggestion)}
                  className="px-2 py-0.5 rounded text-[11px] bg-[#22242c] hover:bg-[#2a2d38] border border-[#2e323d] text-slate-300 cursor-pointer"
                >
                  + {suggestion}
                </button>
              ))}
            </div>
          </div>

          {/* Footer actions */}
          <div className="pt-3 border-t border-[#2b2e38] flex items-center justify-between gap-2">
            <button
              type="button"
              data-testid="btn-delete-toy"
              onClick={() => onDelete(app)}
              className="px-3 py-2 rounded-md bg-rose-500/12 hover:bg-rose-500/20 border border-rose-500/35 text-rose-300 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 size={13} />
              Delete App
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-md bg-[#23252d] hover:bg-[#2d303a] border border-white/8 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-md bg-[#ff6d5a] hover:bg-[#f05a46] text-white font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save size={13} />
                Save Changes
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
