import { PRESET_PALETTES, type ThemePalette, type ToyCustomization } from '../../types/os';
import { partsFor } from '../archetypes';
import type { ToyBlueprint } from '../blueprint';
import { RUNTIME_JS } from '../iframe-runtime';
import { escHtml, inlineJson, safeColor, slugify } from '../util';
import { isIconName, renderIconHtml } from './icons';
import shellStaticCss from './shell.css?raw';

/** Shell stylesheet shared by every built-in toy: palette variables, layout modes, controls. */
function shellCss(p: ThemePalette): string {
  const fb = PRESET_PALETTES[0];
  return `:root{--pp-primary:${safeColor(p.primary, fb.primary)};--pp-secondary:${safeColor(p.secondary, fb.secondary)};--pp-bg:${safeColor(p.bg, fb.bg)};--pp-surface:${safeColor(p.surface, fb.surface)};--pp-text:${safeColor(p.text, fb.text)};--pp-mode:${p.mode === 'light' ? 'light' : 'dark'};--pp-muted:color-mix(in srgb,var(--pp-text) 62%,transparent);--pp-line:color-mix(in srgb,var(--pp-text) 14%,transparent);color-scheme:${p.mode === 'light' ? 'light' : 'dark'}}\n${shellStaticCss.replace(/\r\n/g, '\n').trimEnd()}`;
}

/**
 * Renders a complete, self-contained toy document from a blueprint and the
 * user's personalization.
 */
export function renderToyHtml(bp: ToyBlueprint, c: ToyCustomization, slug = slugify(c.title)): string {
  const parts = partsFor(bp);
  const palette = c.palette;
  const layout = (['bottom', 'top', 'floating-right', 'minimal'] as const).includes(c.buttonLayout) ? c.buttonLayout : 'bottom';
  const modes = c.customModes.filter((m, i, a) => m.trim() && a.indexOf(m) === i && m !== 'Classic');
  const cfg = {
    title: c.title,
    // Engines draw this next to the title (e.g. the arcade start screen), so only
    // emoji are passed; icon names like "wallet" are rendered as SVG in the header.
    icon: isIconName(c.icon) ? '' : c.icon,
    slug,
    archetype: bp.archetype,
    palette: {
      primary: safeColor(palette.primary, PRESET_PALETTES[0].primary),
      secondary: safeColor(palette.secondary, PRESET_PALETTES[0].secondary),
      bg: safeColor(palette.bg, PRESET_PALETTES[0].bg),
      surface: safeColor(palette.surface, PRESET_PALETTES[0].surface),
      text: safeColor(palette.text, PRESET_PALETTES[0].text),
      mode: palette.mode,
    },
    buttonLayout: layout,
    creatorName: c.creatorName ?? null,
    customModes: modes,
    speed: bp.speed,
    gravity: bp.gravity,
    ...parts.cfg,
  };
  const pills = modes.length
    ? `<nav class="pp-modes" id="pp-modes" aria-label="Modes">${['Classic', ...modes]
        .map((m, i) => `<button class="pp-pill${i === 0 ? ' active' : ''}" data-mode="${escHtml(m)}" aria-pressed="${i === 0}">${escHtml(m)}</button>`)
        .join('')}</nav>`
    : '<nav class="pp-modes" id="pp-modes" aria-label="Modes" hidden></nav>';
  const creator = c.creatorName ? `<span class="pp-creator" id="pp-creator">Made for ${escHtml(c.creatorName)}</span>` : '';
  const blueprintMeta = encodeURIComponent(JSON.stringify(bp));
  return `<!DOCTYPE html>
<html lang="en" data-mode="${palette.mode === 'light' ? 'light' : 'dark'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<meta name="theme-color" content="${safeColor(palette.bg, '#000000')}">
<meta name="generator" content="PocketPlay OS builtin-smart">
<meta name="pp-blueprint" content="${blueprintMeta}">
<title>${escHtml(c.title)}</title>
<style>
${shellCss(palette)}
${parts.css}
</style>
</head>
<body>
<div id="pp-app" class="layout-${layout} pp-vis-normal" data-archetype="${bp.archetype}">
<header class="pp-header">
<div class="pp-title"><span class="pp-icon" aria-hidden="true">${renderIconHtml(c.icon)}</span><span class="pp-name">${escHtml(c.title)}</span></div>
${c.subtitle ? `<span class="pp-sub">${escHtml(c.subtitle)}</span>` : ''}
${creator}
</header>
${pills}
<main class="pp-stage" id="pp-stage">
${parts.stage}
</main>
<nav class="pp-controls" id="pp-controls" aria-label="Controls">${parts.controls}</nav>
<div class="pp-toast" id="pp-toast" role="status" aria-live="polite"></div>
</div>
<script>var PP_CFG = ${inlineJson(cfg)};</script>
<script>${RUNTIME_JS}</script>
<script>${parts.script}</script>
</body>
</html>
`;
}
