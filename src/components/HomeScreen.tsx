import { useEffect, useMemo, useState } from 'react';
import { AppWindow, Plus, RotateCcw, Search, X } from 'lucide-react';
import type { ProviderConfig, ToyApp, ToyCategory } from '../types/os';
import { computeAppFootprintBytes } from '../runtime';
import { formatBytes } from './format';
import { HomeHeader } from './home/HomeHeader';
import { homeTheme } from './home/theme';
import { ToyCard, type ToyCardActions } from './home/ToyCard';
import { getWallpaperOption } from './home/wallpapers';

const CATEGORY_FILTERS: Array<{ id: 'all' | ToyCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'game', label: 'Games' },
  { id: 'physics', label: 'Physics' },
  { id: 'music', label: 'Music' },
  { id: 'art', label: 'Art' },
  { id: 'utility', label: 'Utility' },
  { id: 'ai-sim', label: 'AI Sim' },
];

function providerStatusLabel(provider: ProviderConfig): { label: string; isOnlineAi: boolean } {
  switch (provider.mode) {
    case 'pollinations':
      return { label: 'Pollinations AI', isOnlineAi: true };
    case 'puter':
      return { label: 'Puter', isOnlineAi: true };
    case 'openrouter':
      return { label: 'OpenRouter AI', isOnlineAi: true };
    case 'gemini':
      return { label: 'Gemini AI', isOnlineAi: true };
    case 'claude':
      return { label: 'Claude AI', isOnlineAi: true };
    case 'openai':
      return { label: 'OpenAI', isOnlineAi: true };
    case 'ollama':
      return { label: 'Local Ollama', isOnlineAi: true };
    case 'builtin-smart':
    default:
      return { label: 'Offline templates', isOnlineAi: false };
  }
}
export interface HomeScreenProps extends ToyCardActions {
  apps: ToyApp[];
  wallpaperId: string;
  provider: ProviderConfig;
  onSelectWallpaper: (id: string) => void;
  onLaunchApp: (app: ToyApp) => void;
  onOpenCreator: () => void;
  onOpenSettings: () => void;
  onOpenCustomize: (app: ToyApp) => void;
  onOpenEvolve: (app: ToyApp) => void;
  onOpenTimeMachine: (app: ToyApp) => void;
  onOpenInspector: (app: ToyApp) => void;
  onCopyRemixLink: (app: ToyApp) => void;
  onDeleteApp: (app: ToyApp) => void;
  onRestoreStarters: () => void;
  onImportOsAppFile: (file: File) => void;
  topBanner?: React.ReactNode;
}

export function HomeScreen({
  apps,
  wallpaperId,
  provider,
  onSelectWallpaper,
  onLaunchApp,
  onOpenCreator,
  onOpenSettings,
  onOpenCustomize,
  onOpenEvolve,
  onOpenTimeMachine,
  onOpenInspector,
  onCopyRemixLink,
  onDeleteApp,
  onRestoreStarters,
  onImportOsAppFile,
  topBanner,
}: HomeScreenProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | ToyCategory>('all');
  const [openMenuAppId, setOpenMenuAppId] = useState<string | null>(null);

  const wallpaper = getWallpaperOption(wallpaperId);
  const isLight = Boolean(wallpaper.isLight);
  const engineStatus = providerStatusLabel(provider);

  useEffect(() => {
    if (!openMenuAppId) return;
    const handleOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-toy-menu-root]')) return;
      setOpenMenuAppId(null);
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [openMenuAppId]);
  const totalFootprintBytes = useMemo(
    () => apps.reduce((sum, app) => sum + computeAppFootprintBytes(app), 0),
    [apps],
  );

  const filteredApps = useMemo(() => {
    const query = search.trim().toLowerCase();
    return apps.filter((app) => {
      if (category !== 'all' && app.category !== category) return false;
      if (!query) return true;
      const haystack = [
        app.customization.title,
        app.customization.subtitle ?? '',
        app.description,
        app.category,
        app.slug,
        ...(app.versions[app.versions.length - 1]?.skillsUsed ?? []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [apps, category, search]);

  const theme = homeTheme(isLight);
  const { surfaceCard, inputBg, secondaryBtn, mutedText } = theme;

  return (
    <div
      data-testid="os-home-screen"
      className={`min-h-full h-full w-full flex flex-col overflow-hidden transition-colors duration-200 ${wallpaper.className}`}
    >
      {/* Clean SaaS Top Navbar */}
      <HomeHeader
        theme={theme}
        wallpaper={wallpaper}
        engineStatus={engineStatus}
        onSelectWallpaper={onSelectWallpaper}
        onOpenSettings={onOpenSettings}
        onOpenCreator={onOpenCreator}
        onImportOsAppFile={onImportOsAppFile}
      />

      {/* Optional Shared Remix Import Banner */}
      {topBanner && <div className="px-3 sm:px-6 pt-3 shrink-0 max-w-6xl w-full mx-auto">{topBanner}</div>}

      {/* Search, Category Filter Tabs & Metrics */}
      <section className="px-3 sm:px-6 pt-3.5 pb-3 shrink-0">
        <div className="max-w-6xl mx-auto space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className={`flex-1 flex items-center gap-2 rounded-lg px-3 py-2 transition ${inputBg}`}>
              <Search size={15} className={`${mutedText} shrink-0`} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search apps, games, utilities, or skills..."
                aria-label="Search toys"
                className="w-full bg-transparent text-xs sm:text-sm outline-none placeholder:text-slate-500"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="p-0.5 rounded hover:bg-white/10 cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className={`flex items-center justify-end gap-2 text-[11px] font-mono tabular-nums ${mutedText}`}>
              <span>
                {apps.length} {apps.length === 1 ? 'app' : 'apps'} · {formatBytes(totalFootprintBytes)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 os-scroll">
            {CATEGORY_FILTERS.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap border transition cursor-pointer ${
                    active
                      ? isLight
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-[#282b36] text-white border-[#434759]'
                      : isLight
                        ? 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                        : 'bg-[#191a20] text-slate-400 border-[#282b34] hover:text-slate-200 hover:bg-[#22242c]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Workspace Grid */}
      <main className="flex-1 overflow-y-auto px-3 sm:px-6 pb-8 os-scroll">
        <div className="max-w-6xl mx-auto">
          {apps.length === 0 ? (
            <div className="py-12 flex items-center justify-center">
              <div className={`max-w-md w-full rounded-xl p-7 text-center space-y-4 ${surfaceCard}`}>
                <div
                  className={`mx-auto h-12 w-12 rounded-lg border flex items-center justify-center ${
                    isLight ? 'bg-slate-100 border-slate-200 text-[#ff6d5a]' : 'bg-[#252730] border-[#343744] text-[#ff6d5a]'
                  }`}
                >
                  <AppWindow size={22} />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-lg font-semibold tracking-tight">Empty Workspace</h2>
                  <p className={`text-xs sm:text-sm leading-relaxed ${mutedText}`}>
                    No apps installed yet. Create a custom app from a prompt or restore the starter suite and AI studios.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="btn-restore-starters"
                    onClick={onRestoreStarters}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#ff6d5a] hover:bg-[#f05a46] text-white font-semibold text-xs transition cursor-pointer"
                  >
                    <RotateCcw size={14} />
                    Restore Starters
                  </button>
                  <button
                    type="button"
                    onClick={onOpenCreator}
                    className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg font-semibold text-xs transition cursor-pointer ${secondaryBtn}`}
                  >
                    <Plus size={14} />
                    Create New App
                  </button>
                </div>
              </div>
            </div>
          ) : filteredApps.length === 0 ? (
            <div className="py-14 text-center space-y-3">
              <p className={`text-sm font-medium ${mutedText}`}>No apps match &ldquo;{search}&rdquo; in this category.</p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategory('all');
                }}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium border transition cursor-pointer ${secondaryBtn}`}
              >
                Reset Search & Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 pt-1">
              {filteredApps.map((app) => (
                <ToyCard
                  key={app.id}
                  app={app}
                  theme={theme}
                  isMenuOpen={openMenuAppId === app.id}
                  onToggleMenu={() => setOpenMenuAppId((prev) => (prev === app.id ? null : app.id))}
                  onCloseMenu={() => setOpenMenuAppId(null)}
                  onLaunchApp={onLaunchApp}
                  onOpenCustomize={onOpenCustomize}
                  onOpenEvolve={onOpenEvolve}
                  onOpenTimeMachine={onOpenTimeMachine}
                  onOpenInspector={onOpenInspector}
                  onCopyRemixLink={onCopyRemixLink}
                  onDeleteApp={onDeleteApp}
                />
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
