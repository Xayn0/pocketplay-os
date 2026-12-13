import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AppWindow,
  BarChart3,
  BookOpen,
  Bot,
  Calculator,
  Calendar,
  CheckSquare,
  Cloud,
  Code2,
  Compass,
  Cpu,
  Crown,
  Dices,
  ExternalLink,
  FileText,
  Flame,
  Gamepad2,
  Grid3X3,
  History,
  Layers,
  MessageSquare,
  MoreHorizontal,
  Music,
  Orbit,
  Palette,
  Play,
  Plus,
  QrCode,
  Rocket,
  RotateCcw,
  Search,
  Settings,
  Share2,
  Sliders,
  Timer,
  Trash2,
  Type,
  Upload,
  Utensils,
  Wallet,
  Wand2,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import type { ProviderConfig, ToyApp, ToyCategory } from '../types/os';
import { describeHtmlOrigin, HTML_ORIGIN_LABEL, type HtmlOrigin } from '../engine';
import { computeAppFootprintBytes } from '../runtime';
import { isTrustedHostedStudioApp } from '../starters';

/** Origin of the current version of a user-made app (model, template or imported). */
function appOrigin(app: ToyApp): HtmlOrigin {
  const current = app.versions.find((v) => v.version === app.currentVersion) ?? app.versions[app.versions.length - 1];
  return describeHtmlOrigin(current?.html ?? '');
}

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
    name: 'Carbon Dots',
    className: 'os-wallpaper-midnight-neon',
    preview: '#141519',
  },
  {
    id: 'obsidian-glass',
    name: 'Graphite',
    className: 'os-wallpaper-obsidian-glass',
    preview: '#111317',
  },
  {
    id: 'aurora-grid',
    name: 'Grid',
    className: 'os-wallpaper-aurora-grid',
    preview: '#18222e',
  },
  {
    id: 'sunset-ember',
    name: 'Warm Slate',
    className: 'os-wallpaper-sunset-ember',
    preview: '#261b1b',
  },
  {
    id: 'paper-day',
    name: 'Paper Light',
    className: 'os-wallpaper-paper-day',
    preview: '#f1f5f9',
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

export function ToyIcon({ icon, size = 20, className = '' }: { icon: string; size?: number; className?: string }) {
  const key = icon.trim().toLowerCase();
  const props = { size, strokeWidth: 1.9, className };
  switch (key) {
    case 'file-text':
      return <FileText {...props} />;
    case 'crown':
      return <Crown {...props} />;
    case 'wallet':
      return <Wallet {...props} />;
    case 'check-square':
      return <CheckSquare {...props} />;
    case 'calendar':
      return <Calendar {...props} />;
    case 'calculator':
      return <Calculator {...props} />;
    case 'cloud':
      return <Cloud {...props} />;
    case 'terminal':
      return <Code2 {...props} />;
    case 'utensils':
      return <Utensils {...props} />;
    case 'activity':
      return <Activity {...props} />;
    case 'message-square':
      return <MessageSquare {...props} />;
    case 'qr-code':
      return <QrCode {...props} />;
    case 'compass':
      return <Compass {...props} />;
    case 'type':
      return <Type {...props} />;
    case 'bar-chart':
      return <BarChart3 {...props} />;
    case 'grid':
      return <Grid3X3 {...props} />;
    case 'layers':
      return <Layers {...props} />;
    case 'book-open':
      return <BookOpen {...props} />;
    case 'dices':
      return <Dices {...props} />;
    case 'rocket':
      return <Rocket {...props} />;
    case 'app-window':
    case 'sparkles':
      return <AppWindow {...props} />;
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
    case 'wrench':
      return <Wrench {...props} />;
    default:
      return (
        <span
          aria-hidden="true"
          className={`leading-none select-none ${className}`}
          style={{ fontSize: `${Math.round(size * 0.92)}px` }}
        >
          {icon || '⚡'}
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

const CATEGORY_ACCENT: Record<ToyCategory, string> = {
  game: '#ff6d5a',
  physics: '#38bdf8',
  music: '#a78bfa',
  art: '#f59e0b',
  utility: '#34d399',
  'ai-sim': '#60a5fa',
};

function providerStatusLabel(provider: ProviderConfig): { label: string; isOnlineAi: boolean } {
  switch (provider.mode) {
    case 'pollinations':
      return { label: 'Pollinations AI', isOnlineAi: true };
    case 'puter':
      return { label: 'Puter Free AI', isOnlineAi: true };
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
      return { label: 'Offline Engine', isOnlineAi: false };
  }
}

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
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  const navBg = isLight
    ? 'bg-white border-b border-slate-200 text-slate-900'
    : 'bg-[#191a20] border-b border-[#2a2d36] text-slate-100';
  const surfaceCard = isLight
    ? 'bg-white border border-slate-200 hover:border-slate-300 text-slate-900 shadow-xs'
    : 'bg-[#1c1d22] border border-[#2b2e38] hover:border-[#424656] text-slate-100';
  const inputBg = isLight
    ? 'bg-white border border-slate-200 focus-within:border-[#ff6d5a]/70 text-slate-900'
    : 'bg-[#191a20] border border-[#2b2e38] focus-within:border-[#ff6d5a]/70 text-slate-100';
  const secondaryBtn = isLight
    ? 'bg-slate-100 hover:bg-slate-200/80 text-slate-700 border border-slate-200'
    : 'bg-[#23252d] hover:bg-[#2b2e38] text-slate-200 border border-[#323542]';
  const mutedText = isLight ? 'text-slate-500' : 'text-slate-400';

  return (
    <div
      data-testid="os-home-screen"
      className={`min-h-full h-full w-full flex flex-col overflow-hidden transition-colors duration-200 ${wallpaper.className}`}
    >
      {/* Clean SaaS Top Navbar */}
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

            <a
              href="https://xayn0.github.io/evobot-studio/"
              target="_blank"
              rel="noopener noreferrer"
              className={`hidden sm:inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition whitespace-nowrap ${secondaryBtn}`}
            >
              EvoBot Studio ↗
            </a>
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
              {filteredApps.map((app) => {
                const isMenuOpen = openMenuAppId === app.id;
                const isHosted = isTrustedHostedStudioApp(app);
                const iconColor = CATEGORY_ACCENT[app.category] ?? '#94a3b8';

                return (
                  <div
                    key={app.id}
                    data-testid="toy-card"
                    data-app-slug={app.slug}
                    data-app-title={app.customization.title}
                    data-toy-menu-root
                    onClick={() => onLaunchApp(app)}
                    className={`relative rounded-xl p-3.5 transition-colors flex flex-col justify-between gap-3 cursor-pointer ${surfaceCard}`}
                  >
                    {/* Header Row: Icon + Title + Actions Menu */}
                    <div className="flex items-start justify-between gap-2.5">
                      <button
                        type="button"
                        data-testid={`toy-icon-${app.slug}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onLaunchApp(app);
                        }}
                        className="flex items-start gap-2.5 min-w-0 flex-1 text-left cursor-pointer focus:outline-none"
                      >
                        <span
                          className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 border ${
                            isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#252730] border-white/8'
                          }`}
                          style={{ color: iconColor }}
                        >
                          <ToyIcon icon={app.customization.icon} size={18} />
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold leading-snug truncate">
                            {app.customization.title}
                          </div>
                          <div className={`text-xs truncate mt-0.5 ${mutedText}`}>
                            {app.customization.subtitle || app.category}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        data-testid={`toy-menu-${app.slug}`}
                        aria-label={`More options for ${app.customization.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenMenuAppId((prev) => (prev === app.id ? null : app.id));
                        }}
                        className={`h-7 w-7 rounded-md flex items-center justify-center shrink-0 border transition cursor-pointer ${
                          isMenuOpen
                            ? 'bg-[#ff6d5a] text-white border-[#ff6d5a]'
                            : isLight
                              ? 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
                              : 'bg-[#23252d] hover:bg-[#2d303b] text-slate-300 border-white/8'
                        }`}
                      >
                        <MoreHorizontal size={14} />
                      </button>
                    </div>

                    {/* Card Footer Metadata */}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-current/8 text-[11px]">
                      {app.isDefaultGame ? (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded font-medium border ${
                            isLight
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-amber-500/10 text-amber-300 border-amber-500/25'
                          }`}
                        >
                          Default Game
                        </span>
                      ) : app.badgeLabel ? (
                        <span
                          data-testid={`badge-studio-${app.slug}`}
                          className={`inline-flex items-center px-2 py-0.5 rounded font-medium border ${
                            isLight
                              ? 'bg-sky-50 text-sky-800 border-sky-200'
                              : 'bg-sky-500/10 text-sky-300 border-sky-500/25'
                          }`}
                        >
                          {app.badgeLabel}
                        </span>
                      ) : !app.isStarter ? (
                        <span
                          data-testid={`badge-${appOrigin(app)}`}
                          className={`inline-flex items-center px-2 py-0.5 rounded font-medium border ${
                            isLight
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-[#ff6d5a]/10 text-[#ff8a7a] border-[#ff6d5a]/25'
                          }`}
                        >
                          {HTML_ORIGIN_LABEL[appOrigin(app)]}
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded font-medium capitalize border ${
                            isLight
                              ? 'bg-slate-100 text-slate-600 border-slate-200'
                              : 'bg-[#24262e] text-slate-300 border-white/10'
                          }`}
                        >
                          {app.category}
                        </span>
                      )}

                      <span className={`font-mono text-[10px] tabular-nums ${mutedText}`}>
                        {isHosted ? 'Hosted · Live' : `v${app.currentVersion} · ${formatBytes(computeAppFootprintBytes(app))}`}
                      </span>
                    </div>

                    {/* Quick Action Popover Menu */}
                    {isMenuOpen && (
                      <div
                        role="menu"
                        onClick={(e) => e.stopPropagation()}
                        className="absolute top-10 right-3 z-30 w-52 rounded-lg p-1.5 shadow-2xl os-glass-strong text-slate-100 text-xs"
                      >
                        <div className="px-2.5 py-1.5 border-b border-white/8 mb-1">
                          <div className="font-semibold truncate">{app.customization.title}</div>
                          <div className="text-[10px] font-mono text-slate-400">
                            {isHosted
                              ? 'External WebGL/WASM Studio'
                              : `v${app.currentVersion} · ${formatBytes(computeAppFootprintBytes(app))}`}
                          </div>
                        </div>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setOpenMenuAppId(null);
                            onLaunchApp(app);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-white/8 text-left cursor-pointer"
                        >
                          <Play size={13} className="text-[#ff6d5a]" />
                          {isHosted ? 'Launch Studio' : 'Launch'}
                        </button>

                        {isHosted && app.hostedUrl ? (
                          <a
                            href={app.hostedUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            role="menuitem"
                            onClick={() => setOpenMenuAppId(null)}
                            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-white/8 text-left cursor-pointer"
                          >
                            <ExternalLink size={13} className="text-sky-400" />
                            Open Full Tab
                          </a>
                        ) : (
                          <>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuAppId(null);
                                onOpenCustomize(app);
                              }}
                              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-white/8 text-left cursor-pointer"
                            >
                              <Sliders size={13} className="text-slate-300" />
                              Customize
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuAppId(null);
                                onOpenEvolve(app);
                              }}
                              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-white/8 text-left cursor-pointer"
                            >
                              <Wand2 size={13} className="text-amber-300" />
                              Evolve
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuAppId(null);
                                onOpenTimeMachine(app);
                              }}
                              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-white/8 text-left cursor-pointer"
                            >
                              <History size={13} className="text-emerald-400" />
                              Time Machine ({app.versions.length})
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuAppId(null);
                                onCopyRemixLink(app);
                              }}
                              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-white/8 text-left cursor-pointer"
                            >
                              <Share2 size={13} className="text-sky-400" />
                              Copy Remix Link
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenMenuAppId(null);
                                onOpenInspector(app);
                              }}
                              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-white/8 text-left cursor-pointer"
                            >
                              <Code2 size={13} className="text-indigo-300" />
                              Inspect & Export
                            </button>
                          </>
                        )}

                        <div className="my-1 border-t border-white/8" />
                        <button
                          type="button"
                          role="menuitem"
                          data-testid="btn-delete-toy"
                          onClick={() => {
                            setOpenMenuAppId(null);
                            onDeleteApp(app);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md hover:bg-rose-500/15 text-rose-400 text-left font-medium cursor-pointer"
                        >
                          <Trash2 size={13} />
                          {isHosted ? 'Remove' : 'Delete App'}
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
    </div>
  );
}
