import { useState } from 'react';
import { Check, Layout, Palette, Plus, Save, Sliders, Trash2, User, X } from 'lucide-react';
import {
  PRESET_PALETTES,
  type ButtonLayout,
  type ThemePalette,
  type ToyApp,
  type ToyCustomization,
} from '../types/os';
import { ToyIcon } from './HomeScreen';

const ICON_PRESETS = ['flame', 'orbit', 'music', 'bot', '🚀', '🎮', '⚡', '🎨', '⏱️', '🧠', '🪐', '🌟'];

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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-md p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Customize Toy"
    >
      <div
        data-testid="customize-modal"
        className="w-full sm:max-w-xl max-h-[92vh] rounded-t-3xl sm:rounded-3xl os-glass-strong text-slate-100 shadow-2xl flex flex-col overflow-hidden border border-white/15"
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="h-9 w-9 rounded-2xl flex items-center justify-center text-white shadow-lg"
              style={{ background: `linear-gradient(135deg, ${palette.primary}, ${palette.secondary})` }}
            >
              <ToyIcon icon={icon} size={18} />
            </span>
            <div>
              <h2 className="text-base font-bold leading-tight">Customize Toy</h2>
              <p className="text-xs text-slate-400">
                Saves as v{app.currentVersion + 1} with instant Time Machine rollback
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Customize"
            className="h-9 w-9 rounded-xl bg-white/5 hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4 os-scroll">
          {/* Title & Subtitle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="cust-title" className="text-xs font-semibold text-slate-300">
                App Title
              </label>
              <input
                id="cust-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl bg-slate-900/80 border border-white/15 px-3 py-2 text-sm outline-none focus:border-cyan-400/70"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="cust-creator" className="text-xs font-semibold text-slate-300 inline-flex items-center gap-1">
                <User size={12} className="text-emerald-400" />
                Made For Badge
              </label>
              <input
                id="cust-creator"
                type="text"
                value={creatorName}
                onChange={(e) => setCreatorName(e.target.value)}
                placeholder="e.g. Xayn"
                className="w-full rounded-xl bg-slate-900/80 border border-white/15 px-3 py-2 text-sm outline-none focus:border-cyan-400/70"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="cust-subtitle" className="text-xs font-semibold text-slate-300">
              Subtitle
            </label>
            <input
              id="cust-subtitle"
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Short tagline..."
              className="w-full rounded-xl bg-slate-900/80 border border-white/15 px-3 py-2 text-sm outline-none focus:border-cyan-400/70"
            />
          </div>

          {/* Icon Picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Sliders size={13} className="text-cyan-400" />
                App Icon
              </span>
              <input
                type="text"
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                aria-label="Custom icon emoji or name"
                className="w-24 rounded-lg bg-slate-900/80 border border-white/15 px-2 py-1 text-xs text-center outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ICON_PRESETS.map((presetIcon) => (
                <button
                  key={presetIcon}
                  type="button"
                  onClick={() => setIcon(presetIcon)}
                  className={`h-9 w-9 rounded-xl flex items-center justify-center border transition cursor-pointer ${
                    icon === presetIcon
                      ? 'bg-cyan-400/25 border-cyan-400 text-white'
                      : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/15'
                  }`}
                >
                  <ToyIcon icon={presetIcon} size={18} />
                </button>
              ))}
            </div>
          </div>

          {/* Theme Palette Picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Palette size={13} className="text-violet-400" />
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
                    className={`flex items-center gap-2 p-2 rounded-xl border text-left transition cursor-pointer ${
                      active
                        ? 'bg-white/15 border-cyan-400 ring-1 ring-cyan-400/50'
                        : 'bg-slate-900/60 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <span
                      className="h-6 w-6 rounded-lg shrink-0 border border-white/20"
                      style={{ background: `linear-gradient(135deg, ${p.primary}, ${p.secondary})` }}
                    />
                    <span className="text-xs font-medium truncate flex-1">{p.name}</span>
                    {active && <Check size={13} className="text-cyan-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Button Layout */}
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Layout size={13} className="text-sky-400" />
              Button Placement
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {LAYOUT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setButtonLayout(opt.id)}
                  className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                    buttonLayout === opt.id
                      ? 'bg-violet-500/25 border-violet-400 text-violet-100'
                      : 'bg-slate-900/60 border-white/10 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <div className="text-xs font-bold">{opt.label}</div>
                  <div className="text-[10px] opacity-75">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Custom Modes */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-300">Custom Modes</div>
            <div className="flex flex-wrap gap-1.5">
              {customModes.map((mode) => (
                <span
                  key={mode}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-cyan-400/15 text-cyan-200 border border-cyan-400/35"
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
                className="flex-1 rounded-xl bg-slate-900/80 border border-white/15 px-3 py-1.5 text-xs outline-none focus:border-cyan-400/70"
              />
              <button
                type="button"
                onClick={() => addMode(newMode)}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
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
                  className="px-2 py-0.5 rounded-full text-[11px] bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 cursor-pointer"
                >
                  + {suggestion}
                </button>
              ))}
            </div>
          </div>

          {/* Footer actions */}
          <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
            <button
              type="button"
              data-testid="btn-delete-toy"
              onClick={() => onDelete(app)}
              className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 size={14} />
              Delete Toy
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-500 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 shadow-lg hover:brightness-110 cursor-pointer"
              >
                <Save size={14} />
                Save Changes
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
