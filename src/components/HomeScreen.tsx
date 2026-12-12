import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Cpu,
  Flame,
  Gamepad2,
  History,
  MoreHorizontal,
  Music,
  Orbit,
  Palette,
  Play,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Share2,
  Sliders,
  Sparkles,
  Timer,
  Trash2,
  Upload,
  Wand2,
  Wrench,
  X,
  Zap,
  ShieldCheck,
  Code2,
} from 'lucide-react';
import type { ProviderConfig, ToyApp, ToyCategory } from '../types/os';
import { computeAppFootprintBytes } from '../runtime';

export interface WallpaperOption {
  id: string;
  name: string;
  className: string;
  preview: string;
  isLight?: boolean;
}

export const WALLPAPERS: WallpaperOption[] = [
  {
    id: 'midnight-neon',
    name: 'Midnight Neon',
    className: 'os-wallpaper-midnight-neon',
    preview: 'linear-gradient(135deg, #0b132b, #1d4ed8, #7e22ce)',
  },
  {
    id: 'aurora-grid',
    name: 'Aurora Grid',
    className: 'os-wallpaper-aurora-grid',
    preview: 'linear-gradient(135deg, #06212a, #10b981, #0ea5e9)',
  },
  {
    id: 'obsidian-glass',
    name: 'Obsidian Glass',
    className: 'os-wallpaper-obsidian-glass',
    preview: 'linear-gradient(135deg, #050608, #1e293b, #312e81)',
  },
  {
    id: 'sunset-ember',
    name: 'Sunset Ember',
    className: 'os-wallpaper-sunset-ember',
    preview: 'linear-gradient(135deg, #241016, #fb923c, #e11d48)',
  },
  {
    id: 'paper-day',
    name: 'Paper Day',
    className: 'os-wallpaper-paper-day',
    preview: 'linear-gradient(135deg, #f8fafc, #dbeafe, #ccfbf1)',
    isLight: true,
  },
];

export function getWallpaperOption(id?: string): WallpaperOption {
  return WALLPAPERS.find((w) => w.id === id) ?? WALLPAPERS[0];
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function ToyIcon({ icon, size = 28, className = '' }: { icon: string; size?: number; className?: string }) {
  const key = icon.trim().toLowerCase();
  const props = { size, strokeWidth: 2.1, className };
  switch (key) {
    case 'flame':
      return <Flame {...props} />;
    case 'orbit':
      return <Orbit {...props} />;
    case 'music':
      return <Music {...props} />;
    case 'bot':
      return <Bot {...props} />;
    case 'gamepad':
      return <Gamepad2 {...props} />;
    case 'palette':
      return <Palette {...props} />;
    case 'timer':
      return <Timer {...props} />;
    case 'cpu':
      return <Cpu {...props} />;
    case 'zap':
      return <Zap {...props} />;
    case 'sparkles':
      return <Sparkles {...props} />;
    case 'wrench':
      return <Wrench {...props} />;
    default:
      return (
        <span
          aria-hidden="true"
          className={`leading-none select-none ${className}`}
          style={{ fontSize: `${Math.round(size * 0.95)}px` }}
        >
          {icon || '✨'}
        </span>
      );
  }
}

const CATEGORY_FILTERS: Array<{ id: 'all' | ToyCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'game', label: 'Games' },
  { id: 'physics', label: 'Physics' },
  { id: 'music', label: 'Music' },
  { id: 'art', label: 'Art' },
  { id: 'utility', label: 'Utility' },
  { id: 'ai-sim', label: 'AI Sim' },
];

export interface HomeScreenProps {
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
  const [clock, setClock] = useState(() => formatClock(new Date()));
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const wallpaper = getWallpaperOption(wallpaperId);
  const isLight = Boolean(wallpaper.isLight);

  useEffect(() => {
    const id = window.setInterval(() => setClock(formatClock(new Date())), 15_000);
    return () => window.clearInterval(id);
  }, []);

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

  const flagshipApp = useMemo(
    () => apps.find((a) => a.isDefaultGame || a.slug === 'flapsling') ?? apps[0],
    [apps],
  );

  const glassClass = isLight ? 'os-glass-light text-slate-900' : 'os-glass text-slate-100';
  const mutedText = isLight ? 'text-slate-600' : 'text-slate-300/80';

  return (
    <div
      data-testid="os-home-screen"
      className={`min-h-full h-full w-full flex flex-col overflow-hidden transition-colors duration-300 ${wallpaper.className}`}
    >
      {/* Top OS Status Bar */}
      <header className="pt-safe px-4 pb-2 shrink-0">
        <div
          className={`max-w-5xl mx-auto rounded-2xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 shadow-lg ${glassClass}`}
        >
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-xs font-semibold tracking-wider opacity-90">{clock}</span>
            <span className="h-3.5 w-px bg-current opacity-20" />
            <div className="flex items-center gap-1.5">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-gradient-to-br from-cyan-400 to-violet-500 text-slate-950 font-black text-[11px] shadow-sm">
                P
              </span>
              <span className="text-sm font-bold tracking-tight">PocketPlay OS</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs min-w-0">
            <a
              href="https://xayn0.github.io/evobot-studio/"
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap transition ${
                isLight
                  ? 'bg-violet-500/12 text-violet-800 border border-violet-500/30 hover:bg-violet-500/20'
                  : 'bg-violet-400/15 text-violet-200 border border-violet-400/30 hover:bg-violet-400/25'
              }`}
            >
              EvoBot Studio ↗
            </a>

            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium ${
                isLight
                  ? 'bg-emerald-500/15 text-emerald-800 border border-emerald-500/30'
                  : 'bg-emerald-400/15 text-emerald-300 border border-emerald-400/30'
              }`}
            >
              <ShieldCheck size={13} />
              {provider.mode === 'builtin-smart'
                ? 'Zero-API Offline Ready'
                : provider.mode === 'pollinations'
                  ? 'Free Open AI · Zero Key'
                  : `${provider.mode.toUpperCase()} + Offline Fallback`}
            </span>

            <span className={`font-medium ${mutedText}`}>
              {apps.length} {apps.length === 1 ? 'toy' : 'toys'} · {formatBytes(totalFootprintBytes)}
            </span>

            {/* Quick wallpaper swatches */}
            <div className="hidden sm:flex items-center gap-1 pl-1" role="group" aria-label="Quick wallpapers">
              {WALLPAPERS.map((wp) => (
                <button
                  key={wp.id}
                  type="button"
                  title={`Wallpaper: ${wp.name}`}
                  aria-label={`Wallpaper ${wp.name}`}
                  onClick={() => onSelectWallpaper(wp.id)}
                  className={`h-4 w-4 rounded-full transition-transform cursor-pointer ${
                    wp.id === wallpaper.id
                      ? 'ring-2 ring-cyan-400 scale-110'
                      : 'opacity-70 hover:opacity-100 hover:scale-105'
                  }`}
                  style={{ background: wp.preview }}
                />
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Optional Remix Import Banner */}
      {topBanner && <div className="px-4 pb-2 shrink-0 max-w-5xl w-full mx-auto">{topBanner}</div>}

      {/* Search + Category Filter Bar */}
      <section className="px-4 pb-3 shrink-0">
        <div className="max-w-5xl mx-auto space-y-2.5">
          <div className={`flex items-center gap-2 rounded-2xl px-3.5 py-2.5 shadow-md ${glassClass}`}>
            <Search size={17} className="opacity-60 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search your toys, games, synths, or skills..."
              aria-label="Search toys"
              className="w-full bg-transparent text-sm outline-none placeholder:opacity-55"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="p-1 rounded-full hover:bg-white/10 cursor-pointer"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 os-scroll">
            {CATEGORY_FILTERS.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-cyan-400 to-violet-500 text-slate-950 shadow-md shadow-cyan-500/20'
                      : isLight
                        ? 'bg-white/70 text-slate-700 hover:bg-white border border-slate-200/80'
                        : 'bg-slate-900/55 text-slate-200 hover:bg-slate-800/75 border border-white/10'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Launcher App Grid */}
      <main className="flex-1 overflow-y-auto px-4 pb-28 os-scroll">
        <div className="max-w-5xl mx-auto">
          {apps.length === 0 ? (
            <div className="py-12 flex items-center justify-center">
              <div className={`max-w-md w-full rounded-3xl p-7 text-center space-y-4 shadow-2xl ${glassClass}`}>
                <div className="mx-auto h-14 w-14 rounded-2xl bg-gradient-to-br from-cyan-400/20 to-violet-500/25 border border-cyan-400/30 flex items-center justify-center">
                  <Sparkles size={26} className="text-cyan-400" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-xl font-bold tracking-tight">Clean Slate Vault</h2>
                  <p className={`text-sm leading-relaxed ${mutedText}`}>
                    Your personal OS is empty and ready. Create a brand-new playable toy from a prompt or bring back
                    the starter toys &amp; Flagship AI Studios.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    data-testid="btn-restore-starters"
                    onClick={onRestoreStarters}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-500 text-slate-950 font-semibold text-sm shadow-lg hover:brightness-110 transition cursor-pointer"
                  >
                    <RotateCcw size={16} />
                    Restore Starters
                  </button>
                  <button
                    type="button"
                    onClick={onOpenCreator}
                    className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm transition cursor-pointer ${
                      isLight
                        ? 'bg-slate-900 text-white hover:bg-slate-800'
                        : 'bg-white/10 text-white hover:bg-white/20 border border-white/15'
                    }`}
                  >
                    <Plus size={16} />
                    Create New Toy
                  </button>
                </div>
              </div>
            </div>
          ) : filteredApps.length === 0 ? (
            <div className="py-14 text-center space-y-3">
              <p className={`text-sm font-medium ${mutedText}`}>No toys match "{search}" in this category.</p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategory('all');
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-cyan-400/20 text-cyan-300 border border-cyan-400/30 hover:bg-cyan-400/30 transition cursor-pointer"
              >
                Reset Search & Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-4 sm:grid-cols-5 lg:grid-cols-6 gap-x-3 gap-y-5 pt-1">
              {filteredApps.map((app) => {
                const isMenuOpen = openMenuAppId === app.id;
                const { primary, secondary } = app.customization.palette;
                return (
                  <div
                    key={app.id}
                    data-testid="toy-card"
                    data-app-slug={app.slug}
                    data-app-title={app.customization.title}
                    data-toy-menu-root
                    className="relative flex flex-col items-center group"
                  >
                    {/* Quick ⋯ menu trigger */}
                    <button
                      type="button"
                      data-testid={`toy-menu-${app.slug}`}
                      aria-label={`More options for ${app.customization.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuAppId((prev) => (prev === app.id ? null : app.id));
                      }}
                      className={`absolute -top-1.5 right-0.5 sm:right-2 z-10 h-7 w-7 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-md ${
                        isMenuOpen
                          ? 'bg-cyan-400 text-slate-950 scale-105'
                          : isLight
                            ? 'bg-white/90 text-slate-700 hover:bg-white border border-slate-200'
                            : 'bg-slate-900/85 text-slate-200 hover:bg-slate-800 border border-white/15'
                      }`}
                    >
                      <MoreHorizontal size={15} />
                    </button>

                    {/* Clickable Squircle App Icon */}
                    <button
                      type="button"
                      data-testid={`toy-icon-${app.slug}`}
                      onClick={() => onLaunchApp(app)}
                      className="relative w-16 h-16 sm:w-[74px] sm:h-[74px] rounded-[22px] flex items-center justify-center text-white shadow-xl transition-transform duration-150 group-hover:scale-105 active:scale-95 cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-400"
                      style={{
                        background: `linear-gradient(145deg, ${primary}, ${secondary})`,
                        boxShadow: `0 12px 24px -6px ${primary}66, inset 0 1px 1px rgba(255,255,255,0.45)`,
                      }}
                    >
                      <ToyIcon icon={app.customization.icon} size={30} className="drop-shadow-sm" />
                      <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded-full text-[9px] font-bold tracking-wide bg-slate-950/90 text-slate-100 border border-white/20 shadow">
                        v{app.currentVersion}
                      </span>
                    </button>

                    {/* App Label + Optional Default Game Badge */}
                    <div className="mt-2.5 w-full text-center px-0.5 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => onLaunchApp(app)}
                        className="block w-full truncate text-xs sm:text-[13px] font-semibold leading-tight hover:underline cursor-pointer"
                        title={app.customization.title}
                      >
                        {app.customization.title}
                      </button>

                      {app.isDefaultGame ? (
                        <span className="inline-block px-1.5 py-[1px] rounded-full text-[9px] font-bold uppercase tracking-wider bg-amber-400/20 text-amber-300 border border-amber-400/35">
                          Default Game
                        </span>
                      ) : app.badgeLabel ? (
                        <span
                          data-testid={`badge-studio-${app.slug}`}
                          className={`inline-block px-1.5 py-[1px] rounded-full text-[9px] font-bold tracking-wide ${
                            isLight
                              ? 'bg-cyan-500/15 text-cyan-800 border border-cyan-500/35'
                              : 'bg-cyan-400/15 text-cyan-200 border border-cyan-400/35'
                          }`}
                        >
                          {app.badgeLabel}
                        </span>
                      ) : !app.isStarter ? (
                        <span
                          data-testid="badge-ai-made"
                          className={`inline-block px-1.5 py-[1px] rounded-full text-[9px] font-semibold tracking-wide ${
                            isLight
                              ? 'bg-violet-500/15 text-violet-800 border border-violet-500/30'
                              : 'bg-violet-400/15 text-violet-200 border border-violet-400/30'
                          }`}
                        >
                          AI-Made
                        </span>
                      ) : (
                        <span className={`block truncate text-[10px] ${mutedText}`}>
                          {app.customization.subtitle || app.category}
                        </span>
                      )}
                    </div>

                    {/* Quick Action Popover Menu */}
                    {isMenuOpen && (
                      <div
                        role="menu"
                        className="absolute top-8 right-0 z-30 w-48 rounded-2xl p-1.5 shadow-2xl os-glass-strong text-slate-100 text-xs animate-in fade-in"
                      >
                        <div className="px-2.5 py-1.5 border-b border-white/10 mb-1">
                          <div className="font-bold truncate">{app.customization.title}</div>
                          <div className="text-[10px] text-slate-400">
                            v{app.currentVersion} · {formatBytes(computeAppFootprintBytes(app))}
                          </div>
                        </div>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOpenMenuAppId(null);
                            onLaunchApp(app);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-white/10 text-left cursor-pointer"
                        >
                          <Play size={14} className="text-cyan-400" />
                          Launch
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOpenMenuAppId(null);
                            onOpenCustomize(app);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-white/10 text-left cursor-pointer"
                        >
                          <Sliders size={14} className="text-violet-400" />
                          Customize
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOpenMenuAppId(null);
                            onOpenEvolve(app);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-white/10 text-left cursor-pointer"
                        >
                          <Wand2 size={14} className="text-amber-300" />
                          Evolve
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOpenMenuAppId(null);
                            onOpenTimeMachine(app);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-white/10 text-left cursor-pointer"
                        >
                          <History size={14} className="text-emerald-400" />
                          Time Machine ({app.versions.length})
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOpenMenuAppId(null);
                            onCopyRemixLink(app);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-white/10 text-left cursor-pointer"
                        >
                          <Share2 size={14} className="text-sky-400" />
                          Copy Remix Link
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOpenMenuAppId(null);
                            onOpenInspector(app);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-white/10 text-left cursor-pointer"
                        >
                          <Code2 size={14} className="text-indigo-300" />
                          Inspect & Export
                        </button>
                        <div className="my-1 border-t border-white/10" />
                        <button
                          type="button"
                          role="menuitem"
                          data-testid="btn-delete-toy"
                          onClick={() => {
                            setOpenMenuAppId(null);
                            onDeleteApp(app);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-rose-500/20 text-rose-400 text-left font-semibold cursor-pointer"
                        >
                          <Trash2 size={14} />
                          Delete Toy
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Floating Bottom OS Dock */}
      <nav
        aria-label="PocketPlay OS Dock"
        className="fixed bottom-0 inset-x-0 z-20 px-4 pb-safe pt-2 pointer-events-none"
      >
        <div
          className={`pointer-events-auto max-w-lg mx-auto rounded-[28px] px-3 py-2.5 flex items-center justify-between gap-2 shadow-2xl ${glassClass}`}
        >
          {/* Quick-launch FlapSling */}
          <button
            type="button"
            onClick={() => {
              if (flagshipApp) onLaunchApp(flagshipApp);
              else onRestoreStarters();
            }}
            title={flagshipApp ? `Quick launch ${flagshipApp.customization.title}` : 'Restore FlapSling'}
            className="flex flex-col items-center justify-center min-w-[64px] py-1.5 px-2.5 rounded-2xl hover:bg-white/10 transition cursor-pointer"
          >
            <span className="h-9 w-9 rounded-xl bg-gradient-to-br from-orange-400 to-rose-500 text-white flex items-center justify-center shadow-md">
              <Flame size={19} />
            </span>
            <span className="text-[10px] font-semibold mt-1 truncate max-w-[68px]">
              {flagshipApp ? flagshipApp.customization.title : 'FlapSling'}
            </span>
          </button>

          {/* Primary Glowing + Create Toy Button */}
          <button
            type="button"
            data-testid="btn-create-toy"
            onClick={onOpenCreator}
            className="flex-1 max-w-[200px] h-12 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-violet-500 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 shadow-xl os-create-glow hover:brightness-110 active:scale-95 transition cursor-pointer"
          >
            <Plus size={19} strokeWidth={2.75} />
            <span>Create Toy</span>
          </button>

          {/* Import .osapp JSON */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Import .osapp.json"
            className="flex flex-col items-center justify-center min-w-[58px] py-1.5 px-2 rounded-2xl hover:bg-white/10 transition cursor-pointer"
          >
            <span
              className={`h-9 w-9 rounded-xl flex items-center justify-center ${
                isLight ? 'bg-slate-200/80 text-slate-800' : 'bg-white/10 text-slate-100'
              }`}
            >
              <Upload size={18} />
            </span>
            <span className="text-[10px] font-semibold mt-1">Import</span>
          </button>

          {/* Settings */}
          <button
            type="button"
            data-testid="btn-settings"
            onClick={onOpenSettings}
            title="OS Settings"
            className="flex flex-col items-center justify-center min-w-[58px] py-1.5 px-2 rounded-2xl hover:bg-white/10 transition cursor-pointer"
          >
            <span
              className={`h-9 w-9 rounded-xl flex items-center justify-center ${
                isLight ? 'bg-slate-200/80 text-slate-800' : 'bg-white/10 text-slate-100'
              }`}
            >
              <Settings size={18} />
            </span>
            <span className="text-[10px] font-semibold mt-1">Settings</span>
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
      </nav>
    </div>
  );
}

function formatClock(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
