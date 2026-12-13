import type { VerificationReport } from '../types/os';
import { verifyAndRepairToy } from '../runtime/verifier';
import { byteLength, clamp } from './util';

const FORBIDDEN: Array<[RegExp, string]> = [
  [/document\s*\.\s*cookie/, 'touches document.cookie'],
  [/indexedDB/, 'uses indexedDB'],
  [/\beval\s*\(/, 'calls eval('],
  [/\bnew\s+Function\s*\(/, 'calls new Function('],
  [/window\s*\.\s*top\b/, 'accesses window.top'],
  [/window\s*\.\s*parent\b/, 'accesses window.parent'],
  [/<script[^>]*\bsrc\s*=\s*["']?\s*(?:https?:)?\/\//i, 'loads an external script'],
];

const EXTERNAL_LINK_TAG_RE = /<link\b[^>]*\bhref\s*=\s*["']?\s*(?:https?:)?\/\/[^>]*>/gi;

/**
 * Static security & runtime-readiness gate for any toy document (builtin or
 * model generated). Shims `localStorage`/`sessionStorage`, strips external
 * stylesheet links cleanly, and parses inline scripts for JS syntax errors.
 */
export function verifyToyHtml(input: string): VerificationReport & { html: string } {
  const hadUpperDoctype = /^\s*<!DOCTYPE\b/.test(input);
  let html = input;
  const errors: string[] = [];
  const warnings: string[] = [];
  const checks: VerificationReport['checks'] = [];
  const repairNotes: string[] = [];

  const check = (name: string, passed: boolean, detail: string, severity: 'error' | 'warning') => {
    checks.push({ name, passed, detail });
    if (!passed) (severity === 'error' ? errors : warnings).push(`${name}: ${detail}`);
  };

  check('document', /<html[\s>]/i.test(html) && /<\/html>/i.test(html), 'complete <html> document', 'error');

  if (!/<meta[^>]+name=["']viewport["']/i.test(html) && /<head[^>]*>/i.test(html)) {
    html = html.replace(/<head([^>]*)>/i, '<head$1>\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">');
    repairNotes.push('Inserted a mobile viewport meta tag.');
  }
  check('viewport', /<meta[^>]+name=["']viewport["']/i.test(html), 'mobile viewport meta tag', 'error');

  // Auto-repair harmless external <link href> tags (e.g., Google Fonts CSS) into a warning.
  const withoutExternalLinks = html.replace(EXTERNAL_LINK_TAG_RE, '');
  if (withoutExternalLinks !== html) {
    html = withoutExternalLinks;
    repairNotes.push('Stripped external <link href> tag(s) for offline sandbox safety.');
    check('external-link', false, 'stripped external <link href> stylesheet/font tag', 'warning');
  }

  for (const [re, label] of FORBIDDEN) {
    const hit = re.test(html);
    check(`sandbox:${label.replace(/\s+/g, '-')}`, !hit, hit ? `document ${label}` : `never ${label.replace(/^uses |^calls |^touches |^accesses |^loads /, '')}`, 'error');
  }

  // Run full verifier: auto-shims localStorage/sessionStorage and parses inline JS syntax.
  const rt = verifyAndRepairToy(html);
  html = rt.html;
  if (hadUpperDoctype) {
    html = html.replace(/^<!doctype html>/i, '<!DOCTYPE html>');
  }
  for (const note of rt.report.repairNotes) {
    if (!repairNotes.includes(note)) repairNotes.push(note);
  }
  for (const w of rt.report.warnings) {
    if (!warnings.includes(w)) warnings.push(w);
  }

  for (const err of rt.report.errors) {
    // Skip duplicate external <script src> notice already reported clearly above.
    if (/External <script src>/i.test(err) && errors.some((e) => /external script/i.test(e))) continue;
    if (!errors.some((e) => e.toLowerCase().includes(err.toLowerCase()))) {
      errors.push(err);
    }
  }
  const syntaxCheck = rt.report.checks.find((c) => c.name === 'JavaScript Syntax Parse');
  if (syntaxCheck) checks.push(syntaxCheck);

  const scripts = html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) ?? [];
  check('inline-script', scripts.length > 0, `${scripts.length} inline script block(s)`, 'error');
  check('bridge', /PocketPlay/.test(html), 'integrates window.PocketPlay', 'warning');
  check('error-reporting', /reportError/.test(html), 'forwards errors to PocketPlay.reportError', 'warning');
  check('touch', /touch-action/.test(html), 'declares touch-action', 'warning');
  const size = byteLength(html);
  check('size', size < 400_000, `${Math.round(size / 1024)} KB`, size < 1_000_000 ? 'warning' : 'error');

  const score = clamp(100 - errors.length * 25 - warnings.length * 4, 0, 100);
  return {
    html,
    passed: errors.length === 0,
    score,
    errors,
    warnings,
    checks,
    autoRepaired: repairNotes.length > 0,
    repairNotes,
  };
}
