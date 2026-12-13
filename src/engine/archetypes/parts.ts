import { escHtml } from '../util';

/**
 * The archetype-specific pieces of a generated toy document. `renderToyHtml`
 * places them into the shared shell: extra CSS, the stage markup, the control
 * bar buttons, the engine script and engine config merged into `PP_CFG`.
 */
export interface ArchetypeParts {
  css: string;
  stage: string;
  controls: string;
  script: string;
  cfg: Record<string, unknown>;
}

/** Normalizes a stylesheet imported with `?raw` for inlining after the shell CSS. */
export function rawCss(src: string): string {
  return `\n${src.replace(/\r\n/g, '\n').trimEnd()}`;
}

export function btn(act: string, ico: string, label: string, cls = '', extra = ''): string {
  return `<button class="pp-btn${cls ? ` ${cls}` : ''}" data-act="${act}"${extra} aria-label="${escHtml(label)}"><span class="pp-ico">${ico}</span><span class="pp-lbl">${escHtml(label)}</span></button>`;
}

export function slider(id: string, label: string, min: number, max: number, step: number, value: number): string {
  return `<label class="pp-slider"><span>${escHtml(label)}</span><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${escHtml(label)}"></label>`;
}
