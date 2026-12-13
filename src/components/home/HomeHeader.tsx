import { useRef } from 'react';
import {
  Plus,
  Settings,
  Upload,
} from 'lucide-react';
import type { HomeTheme } from './theme';
import { WALLPAPERS, type WallpaperOption } from './wallpapers';

export interface HomeHeaderProps {
  theme: HomeTheme;
  wallpaper: WallpaperOption;
  engineStatus: { label: string; isOnlineAi: boolean };
  onSelectWallpaper: (id: string) => void;
  onOpenSettings: () => void;
  onOpenCreator: () => void;
  onImportOsAppFile: (file: File) => void;
}

/** Top bar: brand, engine status, wallpaper picker, import, settings and "New App". */
export function HomeHeader({
  theme,
  wallpaper,
  engineStatus,
  onSelectWallpaper,
  onOpenSettings,
  onOpenCreator,
  onImportOsAppFile,
}: HomeHeaderProps) {
  const { isLight, navBg, secondaryBtn } = theme;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  return (
      <header className={`pt-safe px-3 sm:px-6 pb-2.5 shrink-0 ${navBg}`}>
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
          {/* Left: Brand Identity */}
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#ff6d5a] text-white font-bold text-xs shrink-0">
              P
            </span>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-sm font-semibold tracking-tight truncate">PocketPlay</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border ${
                  isLight ? 'bg-slate-100 border-slate-200 text-slate-600' : 'bg-[#23252d] border-[#323542] text-slate-400'
                }`}
              >
                OS
              </span>
            </div>
          </div>

          {/* Right: Engine Status + Theme + Actions */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
            <button
              type="button"
              onClick={onOpenSettings}
              title="Configure AI generation engine"
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-medium border transition cursor-pointer ${secondaryBtn}`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${engineStatus.isOnlineAi ? 'bg-emerald-500' : 'bg-amber-400'}`}
              />
              <span className="truncate max-w-[120px] sm:max-w-none">{engineStatus.label}</span>
            </button>

            <div
              className={`hidden sm:flex items-center gap-1 px-2 py-1.5 rounded-md border ${
                isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#23252d] border-[#323542]'
              }`}
              role="group"
              aria-label="Quick wallpapers"
            >
              {WALLPAPERS.map((wp) => (
                <button
                  key={wp.id}
                  type="button"
                  title={`Theme: ${wp.name}`}
                  aria-label={`Wallpaper ${wp.name}`}
                  onClick={() => onSelectWallpaper(wp.id)}
                  className={`h-3.5 w-3.5 rounded-full border transition-transform cursor-pointer ${
                    wp.id === wallpaper.id
                      ? 'ring-2 ring-[#ff6d5a] border-white scale-110'
                      : 'border-white/25 opacity-75 hover:opacity-100'
                  }`}
                  style={{ background: wp.preview }}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Import .osapp.json"
              aria-label="Import"
              className={`h-8 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${secondaryBtn}`}
            >
              <Upload size={13} />
              <span className="hidden sm:inline">Import</span>
            </button>

            <button
              type="button"
              data-testid="btn-settings"
              onClick={onOpenSettings}
              title="Workspace Settings"
              aria-label="Settings"
              className={`h-8 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${secondaryBtn}`}
            >
              <Settings size={13} />
              <span className="hidden sm:inline">Settings</span>
            </button>

            <button
              type="button"
              data-testid="btn-create-toy"
              onClick={onOpenCreator}
              className="h-8 px-3 rounded-md bg-[#ff6d5a] hover:bg-[#f05a46] active:scale-[0.98] text-white font-semibold text-xs inline-flex items-center gap-1.5 transition cursor-pointer shadow-xs"
            >
              <Plus size={14} strokeWidth={2.5} />
              <span>New App</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.osapp,.osapp.json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportOsAppFile(file);
                e.target.value = '';
              }}
            />
          </div>
        </div>
      </header>
  );
}
