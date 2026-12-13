import { joinFragments, orderedFragments, stripDocHeader } from '../../lib/inlineScript';
import type { ButtonLayout, ThemePalette } from '../../types/os';

/**
 * Starter games are hand-written single-page documents. Each one lives in its
 * own folder as three real files, imported as text with Vite's `?raw`:
 *
 *   style.css  - the stylesheet; palette colors are `__PRIMARY__`-style tokens
 *   body.html  - the markup; per-build values are `__TOKEN__` placeholders
 *   game/NN-topic.js - the game code, split by responsibility into fragments
 *                that `starterScript` joins (in file-name order) into one
 *                strict-mode IIFE; `__BOOT__` becomes the config object
 *
 * `renderStarterDocument` fills the tokens and wraps the three parts in the
 * shared document skeleton. A token that is not supplied throws, so a typo
 * in a template cannot silently ship.
 */
export interface StarterTemplate {
  css: string;
  body: string;
  script: string;
}

/** Personalization and layout options accepted by every starter builder. */
export interface StarterBuildOptions {
  palette?: ThemePalette;
  buttonLayout?: ButtonLayout;
  creatorName?: string;
  customModes?: string[];
  title?: string;
}

/** Resolved, already-normalized options for one starter build. */
export interface StarterDocumentConfig {
  title: string;
  palette: ThemePalette;
  buttonLayout: ButtonLayout;
  creatorName: string;
  customModes: string[];
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** JSON that is safe to inline inside a `<script>` element. */
export function safeJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

/** Applies defaults: blank titles fall back to the starter's own name. */
export function resolveStarterConfig(
  options: StarterBuildOptions,
  defaultTitle: string,
  defaultPalette: ThemePalette,
): StarterDocumentConfig {
  return {
    title: (options.title ?? defaultTitle).trim() || defaultTitle,
    palette: options.palette ?? defaultPalette,
    buttonLayout: options.buttonLayout ?? 'bottom',
    creatorName: (options.creatorName ?? '').trim(),
    customModes: options.customModes ?? [],
  };
}

function normalize(src: string): string {
  return src.replace(/\r\n/g, '\n').trimEnd();
}

/** Joins game fragments loaded with `import.meta.glob` into one strict-mode IIFE. */
export function starterScript(modules: Readonly<Record<string, string>>): string {
  return `(function () {\n  'use strict';\n\n${joinFragments(orderedFragments(modules))}\n})();`;
}

/** Replaces every `__NAME__` token; throws on tokens without a value. */
export function fillTokens(src: string, values: Readonly<Record<string, string>>): string {
  return src.replace(/__([A-Z][A-Z0-9_]*[A-Z0-9])__/g, (token, name: string) => {
    const value = values[name];
    if (value === undefined) throw new Error(`Starter template token ${token} has no value`);
    return value;
  });
}

/** The "by <name>" badge in a starter HUD; hidden when no creator is set. */
export function creatorBadgeHtml(tag: 'div' | 'span', creatorName: string): string {
  return creatorName
    ? `<${tag} class="creator-badge" id="creatorBadge">by ${escapeHtml(creatorName)}</${tag}>`
    : `<${tag} class="creator-badge" id="creatorBadge" style="display:none"></${tag}>`;
}

/**
 * Builds a complete starter document. `bodyTokens` supplies values for any
 * starter-specific placeholders in `body.html` beyond the common ones
 * (`TITLE`, `BUTTON_LAYOUT`).
 */
export function renderStarterDocument(
  template: StarterTemplate,
  config: StarterDocumentConfig,
  bodyTokens: Readonly<Record<string, string>> = {},
): string {
  const { palette } = config;
  const css = fillTokens(normalize(template.css), {
    PRIMARY: escapeHtml(palette.primary),
    SECONDARY: escapeHtml(palette.secondary),
    BG: escapeHtml(palette.bg),
    SURFACE: escapeHtml(palette.surface),
    TEXT: escapeHtml(palette.text),
  });
  const body = fillTokens(normalize(template.body), {
    TITLE: escapeHtml(config.title),
    BUTTON_LAYOUT: escapeHtml(config.buttonLayout),
    ...bodyTokens,
  });
  const script = fillTokens(stripDocHeader(template.script), {
    BOOT: safeJson({
      title: config.title,
      palette,
      buttonLayout: config.buttonLayout,
      creatorName: config.creatorName,
      customModes: config.customModes,
    }),
  });

  return `<!DOCTYPE html>
<html lang="en" data-theme-mode="${escapeHtml(palette.mode)}" data-button-layout="${escapeHtml(config.buttonLayout)}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
<title>${escapeHtml(config.title)}</title>
<style>
${css}
</style>
</head>
<body>
${body}

<script>
${script}
</script>
</body>
</html>`;
}
