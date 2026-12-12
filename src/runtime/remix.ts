import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import {
  PRESET_PALETTES,
  type ButtonLayout,
  type SkillId,
  type ThemePalette,
  type ToyApp,
  type ToyCapabilities,
  type ToyCategory,
  type ToyCustomization,
  type ToyVersion,
} from '../types/os';
import { buildPocketPlaySdkScript, prependSandboxHead } from './bridge';
import { utf8ByteLength } from './storage';
import { verifyAndRepairToy } from './verifier';

/**
 * Zero-backend sharing: a mini-app travels as `#remix=<lz-string>` in a URL, or as
 * a JSON file. Everything decoded here is untrusted: fields are re-validated, ids
 * and timestamps are regenerated, and the HTML goes through the verifier.
 */

const REMIX_PARAM = 'remix';
const REMIX_VERSION = 1;
const OS_APP_FORMAT = 'pocketplay-os-app';
// The largest built-in starter is ~62 KB, so these leave generous headroom.
const MAX_COMPRESSED_LENGTH = 500_000;
const MAX_HTML_LENGTH = 400_000;
/** Public share host used when the app runs from localhost or inside the native APK WebView. */
const PUBLIC_SHARE_BASE_URL = 'https://xayn0.github.io/pocketplay-os/';
const MAX_VERSIONS = 50;

const CATEGORIES: ToyCategory[] = ['game', 'physics', 'music', 'art', 'utility', 'ai-sim'];
const LAYOUTS: ButtonLayout[] = ['bottom', 'top', 'floating-right', 'minimal'];
const SKILL_IDS: SkillId[] = [
  'mobile-os-ux',
  'personal-customizer',
  'arcade-2d',
  'physics-sandbox',
  'audio-synth',
  'canvas-art',
  'utility-studio',
  'offline-vault',
];
const DEFAULT_CAPABILITIES: ToyCapabilities = {
  storage: true,
  audio: true,
  haptics: true,
  canvas: true,
  motion: false,
};
const COLOR_RE = /^(?:#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([0-9.,%\s/-]{1,40}\))$/i;

/* ------------------------------- Sanitizers ------------------------------- */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanText(value: unknown, max: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  // eslint-disable-next-line no-control-regex
  const text = value.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  return text || fallback;
}

function cleanColor(value: unknown, fallback: string): string {
  return typeof value === 'string' && COLOR_RE.test(value.trim()) ? value.trim() : fallback;
}

function cleanNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

function slugify(text: string): string {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || 'remixed-toy';
}

function createAppId(): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `app_${Date.now().toString(36)}_${random}`;
}

function sanitizePalette(raw: unknown): ThemePalette {
  const base = PRESET_PALETTES[0];
  if (!isRecord(raw)) return { ...base };
  return {
    id: cleanText(raw.id, 40, 'custom'),
    name: cleanText(raw.name, 40, 'Custom'),
    primary: cleanColor(raw.primary, base.primary),
    secondary: cleanColor(raw.secondary, base.secondary),
    bg: cleanColor(raw.bg, base.bg),
    surface: cleanColor(raw.surface, base.surface),
    text: cleanColor(raw.text, base.text),
    mode: raw.mode === 'light' ? 'light' : 'dark',
  };
}

function sanitizeCustomization(raw: unknown, fallbackTitle: string): ToyCustomization {
  const source = isRecord(raw) ? raw : {};
  const palette = sanitizePalette(source.palette);
  const customization: ToyCustomization = {
    title: cleanText(source.title, 60, fallbackTitle),
    icon: cleanText(source.icon, 32, '✨'),
    badgeColor: cleanColor(source.badgeColor, palette.primary),
    palette,
    buttonLayout: LAYOUTS.includes(source.buttonLayout as ButtonLayout)
      ? (source.buttonLayout as ButtonLayout)
      : 'bottom',
    customModes: Array.isArray(source.customModes)
      ? source.customModes
          .map((mode) => cleanText(mode, 40))
          .filter(Boolean)
          .slice(0, 12)
      : [],
  };
  const subtitle = cleanText(source.subtitle, 120);
  if (subtitle) customization.subtitle = subtitle;
  const creatorName = cleanText(source.creatorName, 40);
  if (creatorName) customization.creatorName = creatorName;
  return customization;
}

function sanitizeCapabilities(raw: unknown): ToyCapabilities {
  const source = isRecord(raw) ? raw : {};
  const pick = (key: keyof ToyCapabilities): boolean =>
    typeof source[key] === 'boolean' ? (source[key] as boolean) : DEFAULT_CAPABILITIES[key];
  return {
    storage: pick('storage'),
    audio: pick('audio'),
    haptics: pick('haptics'),
    canvas: pick('canvas'),
    motion: pick('motion'),
  };
}

function sanitizeSkills(raw: unknown): SkillId[] {
  return Array.isArray(raw) ? raw.filter((id): id is SkillId => SKILL_IDS.includes(id as SkillId)) : [];
}

/** Verifies/repairs one version's HTML; null when the HTML is unsafe or malformed. */
function buildVersion(
  raw: unknown,
  fallbackVersion: number,
  title: string,
  now: number,
  defaults: { prompt: string; changelog: string },
): ToyVersion | null {
  if (!isRecord(raw) || typeof raw.html !== 'string') return null;
  if (raw.html.length === 0 || raw.html.length > MAX_HTML_LENGTH) return null;
  const prompt = cleanText(raw.prompt, 500, defaults.prompt);
  const { html, report } = verifyAndRepairToy(raw.html, { title, prompt });
  if (!report.passed) return null;
  return {
    version: Math.max(1, Math.floor(cleanNumber(raw.version, fallbackVersion))),
    timestamp: cleanNumber(raw.timestamp, now),
    prompt,
    changelog: cleanText(raw.changelog, 300, defaults.changelog),
    skillsUsed: sanitizeSkills(raw.skillsUsed),
    html,
    sizeBytes: utf8ByteLength(html),
    verificationScore: report.score,
  };
}

function buildApp(
  raw: Record<string, unknown>,
  versions: ToyVersion[],
  currentVersion: number,
  now: number,
  timestamps?: { createdAt: number; updatedAt: number },
): ToyApp {
  const customization = sanitizeCustomization(raw.customization, 'Remixed Toy');
  return {
    id: createAppId(),
    slug: slugify(customization.title),
    category: CATEGORIES.includes(raw.category as ToyCategory) ? (raw.category as ToyCategory) : 'game',
    description: cleanText(raw.description, 300),
    isStarter: false,
    isDefaultGame: false,
    pinned: false,
    createdAt: timestamps?.createdAt ?? now,
    updatedAt: timestamps?.updatedAt ?? now,
    currentVersion,
    customization,
    capabilities: sanitizeCapabilities(raw.capabilities),
    versions,
  };
}

function currentVersionOf(app: ToyApp): ToyVersion | undefined {
  return (
    app.versions.find((version) => version.version === app.currentVersion) ??
    app.versions[app.versions.length - 1]
  );
}

/* ------------------------------- Share policy ------------------------------- */

export interface RemixSharePolicyResult {
  allowed: boolean;
  warnings: string[];
  blockedReason?: string;
}

/**
 * Pre-share readiness check for anything leaving the device (share links, exports):
 * re-runs the verifier on the active version. Trademark hits stay warnings so the
 * UI can surface them; unsafe HTML or harmful prompts block the share.
 */
export function checkRemixSharePolicy(app: ToyApp): RemixSharePolicyResult {
  const version = currentVersionOf(app);
  if (!version || !version.html) {
    return { allowed: false, warnings: [], blockedReason: 'This app has no HTML to share' };
  }
  const { report } = verifyAndRepairToy(version.html, {
    title: app.customization.title,
    prompt: version.prompt,
  });
  if (!report.passed) {
    return {
      allowed: false,
      warnings: report.warnings,
      blockedReason: report.errors[0] ?? 'Verification failed',
    };
  }
  return { allowed: true, warnings: report.warnings };
}

/* --------------------------------- URL hash --------------------------------- */

/** Returns `#remix=<compressed>` carrying the app's metadata and current version only. */
export function encodeRemixHash(app: ToyApp): string {
  const version = currentVersionOf(app);
  const payload = {
    v: REMIX_VERSION,
    category: app.category,
    description: app.description,
    customization: app.customization,
    capabilities: app.capabilities,
    version: version
      ? {
          prompt: version.prompt,
          changelog: version.changelog,
          skillsUsed: version.skillsUsed,
          html: version.html,
        }
      : null,
  };
  return `#${REMIX_PARAM}=${compressToEncodedURIComponent(JSON.stringify(payload))}`;
}

/** The current page URL, unless it is a local or native origin nobody else can open. */
function defaultShareBaseUrl(): string {
  if (typeof location === 'undefined') return PUBLIC_SHARE_BASE_URL;
  const { hostname, protocol } = location;
  if (hostname === 'localhost' || hostname === '127.0.0.1' || protocol === 'capacitor:') {
    return PUBLIC_SHARE_BASE_URL;
  }
  return `${location.origin}${location.pathname}`;
}

export function encodeRemixUrl(app: ToyApp, baseUrl?: string): string {
  const base = (baseUrl ?? defaultShareBaseUrl()).split('#')[0];
  return `${base}${encodeRemixHash(app)}`;
}

/**
 * Decodes `#remix=...` (or a full URL containing it) into a fresh local app.
 * Returns null for anything malformed, oversized or unsafe per the verifier.
 */
export function decodeRemixHash(hashOrUrl: string): ToyApp | null {
  if (typeof hashOrUrl !== 'string') return null;
  const match = new RegExp(`(?:^|[#?&])${REMIX_PARAM}=([^&#\\s]+)`).exec(hashOrUrl);
  if (!match || match[1].length > MAX_COMPRESSED_LENGTH) return null;

  let payload: unknown;
  try {
    const json = decompressFromEncodedURIComponent(match[1]);
    if (!json) return null;
    payload = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isRecord(payload) || payload.v !== REMIX_VERSION || !isRecord(payload.version)) return null;

  const now = Date.now();
  const title = sanitizeCustomization(payload.customization, 'Remixed Toy').title;
  const version = buildVersion({ ...payload.version, version: 1, timestamp: now }, 1, title, now, {
    prompt: 'Remixed from a shared link',
    changelog: 'Remixed from a shared link',
  });
  if (!version) return null;
  return buildApp(payload, [version], 1, now);
}

/* ------------------------------- JSON export ------------------------------- */

export function exportOsAppJson(app: ToyApp): string {
  return JSON.stringify({ format: OS_APP_FORMAT, version: REMIX_VERSION, app }, null, 2);
}

/**
 * Imports an app exported by `exportOsAppJson` (or a bare ToyApp JSON). The full
 * version timeline is kept, but every version is re-verified and the app gets a
 * fresh local id. Returns null when the file is malformed or its current version is unsafe.
 */
export function importOsAppJson(json: string): ToyApp | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  const raw = isRecord(parsed) && isRecord(parsed.app) ? parsed.app : parsed;
  if (!isRecord(raw) || !Array.isArray(raw.versions)) return null;

  const now = Date.now();
  const title = sanitizeCustomization(raw.customization, 'Imported Toy').title;
  const versions: ToyVersion[] = [];
  raw.versions.slice(0, MAX_VERSIONS).forEach((entry, index) => {
    const version = buildVersion(entry, index + 1, title, now, {
      prompt: 'Imported app',
      changelog: 'Imported app',
    });
    if (version && !versions.some((existing) => existing.version === version.version)) versions.push(version);
  });
  if (versions.length === 0) return null;

  const requested = Math.floor(cleanNumber(raw.currentVersion, versions[versions.length - 1].version));
  if (!versions.some((version) => version.version === requested)) return null;

  const createdAt = cleanNumber(raw.createdAt, now);
  return buildApp(raw, versions, requested, now, {
    createdAt,
    updatedAt: cleanNumber(raw.updatedAt, createdAt),
  });
}

/* ----------------------------- Standalone export ----------------------------- */

/** A single HTML file that works offline in any browser, with an in-memory `window.PocketPlay` shim. */
export function exportStandaloneHtml(app: ToyApp): string {
  const version = currentVersionOf(app);
  const source = version?.html ?? '<!doctype html><html><head></head><body></body></html>';
  const { html } = verifyAndRepairToy(source, { title: app.customization.title });
  return prependSandboxHead(html, buildPocketPlaySdkScript(app, { standalone: true }));
}
