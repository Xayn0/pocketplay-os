import {
  Code2,
  ExternalLink,
  History,
  MoreHorizontal,
  Play,
  Share2,
  Sliders,
  Trash2,
  Wand2,
} from 'lucide-react';
import type { ToyApp, ToyCategory } from '../../types/os';
import { describeHtmlOrigin, HTML_ORIGIN_LABEL, type HtmlOrigin } from '../../engine';
import { computeAppFootprintBytes } from '../../runtime';
import { isTrustedHostedStudioApp } from '../../starters';
import { formatBytes } from '../format';
import type { HomeTheme } from './theme';
import { ToyIcon } from './ToyIcon';

const CATEGORY_ACCENT: Record<ToyCategory, string> = {
  game: '#ff6d5a',
  physics: '#38bdf8',
  music: '#a78bfa',
  art: '#f59e0b',
  utility: '#34d399',
  'ai-sim': '#60a5fa',
};

/** Origin of the current version of a user-made app (model, template or imported). */
const CATEGORY_LABEL: Record<ToyCategory, string> = {
  game: 'Game',
  physics: 'Physics',
  music: 'Music',
  art: 'Art',
  utility: 'Utility',
  'ai-sim': 'AI sim',
};

function appOrigin(app: ToyApp): HtmlOrigin {
  const current = app.versions.find((v) => v.version === app.currentVersion) ?? app.versions[app.versions.length - 1];
  return describeHtmlOrigin(current?.html ?? '');
}

export interface ToyCardActions {
  onLaunchApp: (app: ToyApp) => void;
  onOpenCustomize: (app: ToyApp) => void;
  onOpenEvolve: (app: ToyApp) => void;
  onOpenTimeMachine: (app: ToyApp) => void;
  onOpenInspector: (app: ToyApp) => void;
  onCopyRemixLink: (app: ToyApp) => void;
  onDeleteApp: (app: ToyApp) => void;
}

export interface ToyCardProps extends ToyCardActions {
  app: ToyApp;
  theme: HomeTheme;
  isMenuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
}

/** One app on the home grid, with its badge, size and quick-action menu. */
export function ToyCard({
  app,
  theme,
  isMenuOpen,
  onToggleMenu,
  onCloseMenu,
  onLaunchApp,
  onOpenCustomize,
  onOpenEvolve,
  onOpenTimeMachine,
  onOpenInspector,
  onCopyRemixLink,
  onDeleteApp,
}: ToyCardProps) {
  const { isLight, surfaceCard, mutedText } = theme;
  const isHosted = isTrustedHostedStudioApp(app);
  const iconColor = CATEGORY_ACCENT[app.category] ?? '#94a3b8';
  const origin = appOrigin(app);

  return (
    <div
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
            onToggleMenu();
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
            data-testid={`badge-${origin}`}
            className={`inline-flex items-center px-2 py-0.5 rounded font-medium border ${
              isLight
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-[#ff6d5a]/10 text-[#ff8a7a] border-[#ff6d5a]/25'
            }`}
          >
            {HTML_ORIGIN_LABEL[origin]}
          </span>
        ) : (
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded font-medium border ${
              isLight
                ? 'bg-slate-100 text-slate-600 border-slate-200'
                : 'bg-[#24262e] text-slate-300 border-white/10'
            }`}
          >
            {CATEGORY_LABEL[app.category] ?? app.category}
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
              onCloseMenu();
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
              onClick={onCloseMenu}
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
                  onCloseMenu();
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
                  onCloseMenu();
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
                  onCloseMenu();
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
                  onCloseMenu();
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
                  onCloseMenu();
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
              onCloseMenu();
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
}
