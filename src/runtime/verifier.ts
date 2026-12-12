import type { VerificationCheck, VerificationReport } from '../types/os';

/**
 * Static security & play-policy gate plus structural/JS smoke check for toy HTML.
 * Hard problems become `errors` (the toy is blocked); fixable problems are
 * auto-repaired and listed in `repairNotes`; softer concerns are `warnings`.
 */

const VIEWPORT_TAG =
  '<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">';

const STORAGE_SHIM_RE = /<script data-pocketplay-shim="storage">[\s\S]*?<\/script>\s*/gi;

const STORAGE_SHIM = `<script data-pocketplay-shim="storage">(function(){function mk(){var m=Object.create(null);return{getItem:function(k){k=String(k);return k in m?m[k]:null},setItem:function(k,v){m[String(k)]=String(v)},removeItem:function(k){delete m[String(k)]},clear:function(){m=Object.create(null)},key:function(i){var ks=Object.keys(m);return i<ks.length?ks[i]:null},get length(){return Object.keys(m).length}}}var l=mk(),s=mk();window.__pp_localStorage=l;window.__pp_sessionStorage=s;try{Object.defineProperty(window,'local'+'Storage',{value:l,configurable:true})}catch(e){}try{Object.defineProperty(window,'session'+'Storage',{value:s,configurable:true})}catch(e){}})();</script>\n`;

const TRADEMARKS = [
  'flappy bird',
  'angry birds',
  'super mario',
  'pokemon',
  'pokémon',
  'pac-man',
  'pacman',
  'tetris',
  'minecraft',
  'candy crush',
  'subway surfers',
  'temple run',
  'fruit ninja',
  'among us',
  'fortnite',
  'roblox',
  'sonic the hedgehog',
];

const HARMFUL_PROMPT_RE =
  /\b(phish(?:ing)?|credential\s*(?:stealer|harvest\w*)|password\s*stealer|steal\s+(?:passwords?|credentials?|cookies|tokens?)|key\s*logger|keylogger|ransomware|malware|botnet|ddos|cookie\s*stealer)\b/i;

interface PatternRule {
  re: RegExp;
  message: string;
}

/* ------------------------------ Linear tag scan ------------------------------ */

/**
 * Regexes like `<script\b[^>]*\bsrc` restart at every `<script` and rescan the
 * rest of the tag, which is quadratic on input such as `'<script'.repeat(n)`.
 * Tag-level checks use this scanner instead: like a browser, a tag runs from
 * `<name` to the next `>` and scanning resumes after it, so tags never overlap
 * and the whole pass is linear. Skipped text always sits inside a tag the browser
 * also sees (its tag can only end at that `>` or later), so no real tag is hidden.
 */
interface StartTag {
  name: string;
  attrs: string;
  start: number;
  end: number;
}

function collectStartTags(html: string): StartTag[] {
  const tags: StartTag[] = [];
  const open = /<([a-z][a-z0-9-]{0,63})(?=[\s/>])/gi;
  let match: RegExpExecArray | null;
  while ((match = open.exec(html)) !== null) {
    const gt = html.indexOf('>', open.lastIndex);
    if (gt === -1) break;
    tags.push({ name: match[1].toLowerCase(), attrs: html.slice(open.lastIndex, gt), start: match.index, end: gt + 1 });
    open.lastIndex = gt + 1;
  }
  return tags;
}

const EXTERNAL_SRC_RE = /\bsrc\s*=\s*["']?\s*(?:https?:)?\/\//i;
const EXTERNAL_HREF_RE = /\bhref\s*=\s*["']?\s*(?:https?:)?\/\//i;
const EXTERNAL_MEDIA_TAGS = new Set(['img', 'audio', 'video', 'source', 'iframe', 'embed', 'object']);

interface TagRule {
  test: (tag: StartTag) => boolean;
  message: string;
}

const isExternalScript = (tag: StartTag): boolean => tag.name === 'script' && EXTERNAL_SRC_RE.test(tag.attrs);
const isExternalLink = (tag: StartTag): boolean => tag.name === 'link' && EXTERNAL_HREF_RE.test(tag.attrs);

/** Blocked outright: tags that load executable code or send data off-device. */
const NETWORK_TAG_RULES: TagRule[] = [
  { test: isExternalScript, message: 'External <script src> is not allowed (stripped)' },
  {
    test: (tag) => tag.name === 'form' && /\baction\s*=\s*["']?\s*(?:https?:)?\/\//i.test(tag.attrs),
    message: 'Forms posting to external servers are blocked',
  },
  {
    test: (tag) => tag.name === 'meta' && /http-equiv\s*=\s*["']?refresh/i.test(tag.attrs),
    message: 'Meta refresh redirects are blocked',
  },
];

/** Blocked outright: network exfiltration and ad/tracking networks. */
const NETWORK_RULES: PatternRule[] = [
  { re: /\bfetch\s*\(\s*[`'"]\s*(?:https?:)?\/\//i, message: 'Network call fetch(http…) is blocked' },
  { re: /\bXMLHttpRequest\b/, message: 'XMLHttpRequest network access is blocked' },
  { re: /\bnew\s+(?:WebSocket|EventSource)\s*\(/, message: 'WebSocket/EventSource network access is blocked' },
  { re: /\bnavigator\s*\.\s*sendBeacon\b/, message: 'navigator.sendBeacon exfiltration is blocked' },
  {
    re: /doubleclick|googlesyndication|googleadservices|adsbygoogle|amazon-adsystem|taboola|outbrain/i,
    message: 'Ad network reference detected',
  },
];

/** Removes external `<script src>` (with an adjacent `</script>`) and `<link href>` tags. */
function stripExternalTags(html: string, tags: StartTag[]): string {
  const closeScript = /\s*<\/script\s*>/iy;
  let out = '';
  let cursor = 0;
  for (const tag of tags) {
    if (tag.start < cursor || !(isExternalScript(tag) || isExternalLink(tag))) continue;
    let end = tag.end;
    if (tag.name === 'script') {
      closeScript.lastIndex = end;
      if (closeScript.exec(html)) end = closeScript.lastIndex;
    }
    out += html.slice(cursor, tag.start);
    cursor = end;
  }
  return cursor === 0 ? html : out + html.slice(cursor);
}

/* ------------------------- Lazy open…close patterns ------------------------- */

const SCRIPT_CLOSE_RE = /<\/script\s*>/gi;

/** End offset of the last `closeRe` match (a global regex), or 0 when there is none. */
function endOfLastMatch(html: string, closeRe: RegExp): number {
  closeRe.lastIndex = 0;
  let end = 0;
  let match: RegExpExecArray | null;
  while ((match = closeRe.exec(html)) !== null) end = match.index + match[0].length;
  return end;
}

/**
 * Applies `transform` only to the text up to the last closing tag. A lazy
 * `open[\s\S]*?close` pattern can never match past it, and leaving out the tail
 * stops every unclosed opener there from rescanning to the end (quadratic time).
 */
function beforeLastClose(html: string, closeRe: RegExp, transform: (head: string) => string): string {
  const end = endOfLastMatch(html, closeRe);
  return end === 0 ? html : transform(html.slice(0, end)) + html.slice(end);
}

function stripStorageShim(html: string): string {
  const end = endOfLastMatch(html, SCRIPT_CLOSE_RE);
  if (end === 0) return html;
  // STORAGE_SHIM_RE also eats the whitespace after `</script>`, so include it.
  const trailing = /\s*/y;
  trailing.lastIndex = end;
  trailing.exec(html);
  return html.slice(0, trailing.lastIndex).replace(STORAGE_SHIM_RE, '') + html.slice(trailing.lastIndex);
}

function hasViewportMeta(html: string): boolean {
  return collectStartTags(html).some((tag) => tag.name === 'meta' && /name\s*=\s*["']?viewport/i.test(tag.attrs));
}

/** Blocked outright: sandbox-escape / code-injection primitives. */
const SANDBOX_RULES: PatternRule[] = [
  { re: /(?<![\w$.])eval\s*\(/, message: 'eval() is not allowed' },
  { re: /\bnew\s+Function\s*\(/, message: 'new Function() is not allowed' },
  { re: /\bdocument\s*\.\s*cookie\b/, message: 'document.cookie access is not allowed' },
  { re: /\bwindow\s*\.\s*top\b|(?<![\w$.])top\s*\.\s*(?:location|document)\b/, message: 'window.top access is not allowed' },
  {
    re: /\b(?:window\s*\.\s*)?parent\s*\.\s*document\b|\bwindow\s*\.\s*opener\b/,
    message: 'Access to parent/opener document is not allowed',
  },
];

const LOCAL_STORAGE_RE = /\b(localStorage|sessionStorage)\b/;

function isPlainJsType(attrs: string): boolean {
  const type = /\btype\s*=\s*["']?([^"'\s>]+)/i.exec(attrs)?.[1]?.toLowerCase();
  return !type || type === 'text/javascript' || type === 'application/javascript' || type === 'text/ecmascript';
}

/** Rewrites simple `localStorage`/`sessionStorage` usages inside inline script bodies to in-memory shims. */
function rewriteStorageUsage(html: string): { html: string; changed: boolean } {
  let changed = false;
  const next = beforeLastClose(html, SCRIPT_CLOSE_RE, (head) =>
    head.replace(
      /(<script(?=[\s/>]))([^<>]{0,2048})(>)([\s\S]*?)(<\/script\s*>)/gi,
      (match, open: string, attrs: string, close: string, code: string, end: string) => {
        if (/\bsrc\s*=/i.test(attrs) || !isPlainJsType(attrs) || !LOCAL_STORAGE_RE.test(code)) return match;
        const rewritten = code
          .replace(/\b(?:window|globalThis|self)\s*\.\s*(localStorage|sessionStorage)\b/g, '__pp_$1')
          .replace(/(?<![\w$.'"`])(localStorage|sessionStorage)\b(?=\s*[.[])/g, '__pp_$1');
        if (rewritten !== code) changed = true;
        return `${open}${attrs}${close}${rewritten}${end}`;
      },
    ),
  );
  return { html: next, changed };
}

function hasDoctype(html: string): boolean {
  return /^\s*<!doctype\s+html/i.test(html);
}

/** Makes sure the document has doctype, html, head and body. Pushes a note for each repair. */
function repairShell(input: string, notes: string[]): string {
  const hadDoctype = hasDoctype(input);
  let html = input.replace(/<!doctype[^>]{0,256}>/gi, '').trim();
  const hasHtml = /<html\b/i.test(html);
  const hasHead = /<head\b/i.test(html);
  const hasBody = /<body\b/i.test(html);

  if (!hasBody) {
    const headEnd = endOfLastMatch(html, /<\/head\s*>/gi);
    const headBlock = /<head\b[^<>]{0,2048}>([\s\S]*?)<\/head\s*>/i.exec(html.slice(0, headEnd));
    const headInner = headBlock?.[1] ?? '';
    const withoutHead = headBlock
      ? html.slice(0, headBlock.index) + html.slice(headBlock.index + headBlock[0].length)
      : html;
    const rest = withoutHead.replace(/<\/?html\b[^<>]{0,2048}>/gi, '').trim();
    html = `<html lang="en">\n<head>${headInner}</head>\n<body>\n${rest}\n</body>\n</html>`;
    notes.push('Wrapped content in a complete HTML document (html/head/body)');
  } else if (!hasHtml) {
    html = `<html lang="en">\n${hasHead ? '' : '<head></head>\n'}${html}\n</html>`;
    notes.push('Added missing <html> root element');
  } else if (!hasHead) {
    html = html.replace(/(<html\b[^<>]{0,2048}>)/i, (m) => `${m}\n<head></head>`);
    notes.push('Added missing <head> element');
  }

  if (!hadDoctype) notes.push('Added missing <!doctype html>');
  return `<!doctype html>\n${html}`;
}

function addToHead(html: string, markup: string): string {
  return html.replace(/<head\b[^<>]{0,2048}>/i, (m) => `${m}\n${markup}`);
}

function hasVisibleSurface(html: string): boolean {
  const body = /<body\b[^<>]{0,2048}>([\s\S]*?)(?:<\/body\s*>|$)/i.exec(html)?.[1] ?? '';
  let markup = beforeLastClose(body, SCRIPT_CLOSE_RE, (head) =>
    head.replace(/<script\b[\s\S]*?<\/script\s*>/gi, (m) =>
      /document\.(?:body|createElement|write|getElementById)|innerHTML|getContext|appendChild|insertAdjacentHTML|\.append\(/.test(m)
        ? '<div></div>'
        : '',
    ),
  );
  markup = beforeLastClose(markup, /<\/style\s*>/gi, (head) => head.replace(/<style\b[\s\S]*?<\/style\s*>/gi, ''));
  markup = beforeLastClose(markup, /-->/g, (head) => head.replace(/<!--[\s\S]*?-->/g, ''));
  if (/<(?:canvas|svg|img|button|input|video|audio|select|textarea|main|section|article|div|p|h[1-6]|span|a|ul|ol|table)\b/i.test(markup)) {
    return true;
  }
  return markup.replace(/<[^<>]{0,2048}>/g, '').trim().length > 0;
}

export function verifyAndRepairToy(
  html: string,
  appMeta?: { title?: string; prompt?: string },
): { html: string; report: VerificationReport } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const repairNotes: string[] = [];
  const checks: VerificationCheck[] = [];

  /* --- Prompt & IP policy --- */
  const metaText = `${appMeta?.title ?? ''}\n${appMeta?.prompt ?? ''}`;
  const lowerMeta = metaText.toLowerCase();
  let policyErrors = 0;
  if (HARMFUL_PROMPT_RE.test(metaText)) {
    errors.push('Prompt requests potentially harmful behavior (phishing / credential theft / malware); blocked');
    policyErrors += 1;
  }
  const trademarkHits = TRADEMARKS.filter((mark) => lowerMeta.includes(mark));
  for (const mark of trademarkHits) {
    warnings.push(
      `"${mark}" may be a trademarked title or character. Fine for a personal toy, but rename and redraw before publishing publicly.`,
    );
  }

  /* --- Structural repair --- */
  let working = stripStorageShim(html);
  const shimWasPresent = working !== html;
  const structuralNotes: string[] = [];
  working = repairShell(working, structuralNotes);
  const shellRepaired = structuralNotes.length > 0;

  let viewportRepaired = false;
  if (!hasViewportMeta(working)) {
    working = addToHead(working, VIEWPORT_TAG);
    structuralNotes.push('Added mobile viewport meta tag');
    viewportRepaired = true;
  }
  if (!collectStartTags(working).some((tag) => tag.name === 'meta' && /charset/i.test(tag.attrs))) {
    working = addToHead(working, '<meta charset="utf-8">');
    structuralNotes.push('Added UTF-8 charset meta tag');
  }
  repairNotes.push(...structuralNotes);

  const hasBody = /<body\b/i.test(working);
  checks.push({
    name: 'DOCTYPE/Root Shell',
    passed: hasDoctype(working) && /<html\b/i.test(working) && hasBody,
    detail: shellRepaired ? 'Missing document shell was auto-repaired' : 'Valid doctype, html and body present',
  });
  checks.push({
    name: 'Mobile Viewport',
    passed: hasViewportMeta(working),
    detail: viewportRepaired ? 'Viewport meta was missing and has been added' : 'Viewport meta present',
  });

  /* --- Network / ads / external resources --- */
  const externalFound: string[] = [];
  const startTags = collectStartTags(working);
  const hadExternalScript = startTags.some(isExternalScript);
  const hadExternalLink = startTags.some(isExternalLink);
  for (const rule of NETWORK_TAG_RULES) {
    if (startTags.some(rule.test)) externalFound.push(rule.message);
  }
  for (const rule of NETWORK_RULES) {
    if (rule.re.test(working)) externalFound.push(rule.message);
  }
  // Auto-repair harmless external <link href> tags (e.g. Google Fonts CSS) as warnings,
  // while keeping external <script src> hard-blocked and stripped.
  const stripped = stripExternalTags(working, startTags);
  if (stripped !== working) {
    if (hadExternalScript) {
      repairNotes.push('Stripped external <script src> tags');
    }
    if (hadExternalLink) {
      warnings.push('External <link href> (such as web fonts or external stylesheets) was stripped for offline sandbox safety');
      repairNotes.push('Auto-repaired: stripped external <link href> tags for offline sandbox safety');
    }
    working = stripped;
  }
  errors.push(...externalFound);

  const remainingTags = stripped === working ? startTags : collectStartTags(working);
  if (/\bfetch\s*\(/.test(working) && !externalFound.some((m) => m.startsWith('Network call'))) {
    warnings.push('fetch() is used; all network access is blocked by the sandbox CSP');
  }
  if (remainingTags.some((tag) => EXTERNAL_MEDIA_TAGS.has(tag.name) && EXTERNAL_SRC_RE.test(tag.attrs))) {
    warnings.push('External media/frame sources will be blocked by the sandbox CSP; embed assets as data: URIs');
  }
  if (/@import\s+(?:url\()?\s*["']?\s*(?:https?:)?\/\//i.test(working) || /url\(\s*["']?\s*(?:https?:)?\/\//i.test(working)) {
    warnings.push('External CSS resources (@import/url) will be blocked by the sandbox CSP');
  }
  if (remainingTags.some((tag) => tag.name === 'script' && /\bsrc\s*=/i.test(tag.attrs))) {
    warnings.push('Script with a src attribute will not load inside the sandbox; inline the code instead');
  }
  checks.push({
    name: 'No External CDNs/Ads',
    passed: externalFound.length === 0,
    detail: externalFound.length ? externalFound.join('; ') : 'No external scripts, styles, ad networks or network calls',
  });

  /* --- Sandbox isolation --- */
  const sandboxFound: string[] = [];
  for (const rule of SANDBOX_RULES) {
    if (rule.re.test(working)) sandboxFound.push(rule.message);
  }
  errors.push(...sandboxFound);
  checks.push({
    name: 'Sandbox Isolation (no top/cookie/eval)',
    passed: sandboxFound.length === 0,
    detail: sandboxFound.length ? sandboxFound.join('; ') : 'No eval, cookie or top/parent access',
  });

  /* --- Raw storage access --- */
  const rewritten = rewriteStorageUsage(working);
  const usedRawStorage = rewritten.changed || LOCAL_STORAGE_RE.test(working);
  if (usedRawStorage) {
    working = rewritten.html;
    warnings.push(
      'Raw localStorage/sessionStorage detected; replaced with an in-memory shim so the toy cannot crash in the sandbox. Data will not persist: use window.PocketPlay.storage instead.',
    );
    repairNotes.push('Replaced localStorage/sessionStorage with in-memory shim');
  }
  if (usedRawStorage || shimWasPresent) {
    working = addToHead(working, STORAGE_SHIM.trimEnd());
  }
  checks.push({
    name: 'Storage Isolation',
    passed: true,
    detail: usedRawStorage
      ? 'Raw localStorage/sessionStorage usage was auto-repaired with an in-memory shim'
      : 'No raw browser storage usage',
  });

  /* --- JavaScript syntax --- */
  let jsSyntaxValid = true;
  const syntaxErrors: string[] = [];
  const scriptRe = /<script(?=[\s/>])([^<>]{0,2048})>([\s\S]*?)<\/script\s*>/gi;
  let scriptIndex = 0;
  let match: RegExpExecArray | null;
  const withoutShim = stripStorageShim(working);
  const scanTarget = withoutShim.slice(0, endOfLastMatch(withoutShim, SCRIPT_CLOSE_RE));
  while ((match = scriptRe.exec(scanTarget)) !== null) {
    const attrs = match[1];
    const code = match[2];
    if (/\bsrc\s*=/i.test(attrs)) continue;
    scriptIndex += 1;
    if (!isPlainJsType(attrs) || code.trim() === '') continue;
    try {
      // Compile only; never invoked.
      new Function(code);
    } catch (error) {
      jsSyntaxValid = false;
      const message = error instanceof Error ? error.message : String(error);
      syntaxErrors.push(`JavaScript syntax error in inline script #${scriptIndex}: ${message}`);
    }
  }
  errors.push(...syntaxErrors);
  checks.push({
    name: 'JavaScript Syntax Parse',
    passed: jsSyntaxValid,
    detail: jsSyntaxValid ? `${scriptIndex} inline script(s) parsed cleanly` : syntaxErrors.join('; '),
  });

  /* --- Visible UI surface --- */
  const visible = hasVisibleSurface(working);
  if (!visible) warnings.push('The toy has no visible UI surface (empty body); it would render a blank screen');
  checks.push({
    name: 'Visible UI Surface',
    passed: visible,
    detail: visible ? 'Body contains visible UI or scripts that build it' : 'Body appears empty',
  });

  checks.push({
    name: 'Prompt & IP Policy',
    passed: policyErrors === 0,
    detail:
      policyErrors > 0
        ? 'Harmful prompt pattern detected'
        : trademarkHits.length
          ? `Possible trademark reference: ${trademarkHits.join(', ')} (warning only)`
          : 'No policy concerns',
  });

  const autoRepaired = repairNotes.length > 0;
  const rawScore = 100 - errors.length * 30 - warnings.length * 5 - repairNotes.length * 2;
  const score = Math.max(0, Math.min(100, rawScore));
  const passed = errors.length === 0 && jsSyntaxValid && hasBody;

  return {
    html: working,
    report: { passed, score, errors, warnings, checks, autoRepaired, repairNotes },
  };
}
