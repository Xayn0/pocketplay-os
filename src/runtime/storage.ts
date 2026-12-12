import type { ButtonLayout, ProviderConfig, ProviderMode, ToyApp } from '../types/os';
import { getPreferredEnvProviderConfig, resolveEffectiveProviderConfig } from '../config/envKeys';

/**
 * Resilient client-side App Vault. Backed by `localStorage`, with an in-memory
 * Map fallback whenever `localStorage` is missing, blocked, or out of quota.
 */

export const STORAGE_KEYS = {
  apps: 'pocketplay:v1:apps',
  prefs: 'pocketplay:v1:prefs',
  provider: 'pocketplay:v1:provider',
  appDataPrefix: 'pocketplay:v1:appdata:',
} as const;

export const appDataKey = (appId: string): string => `${STORAGE_KEYS.appDataPrefix}${appId}`;

/** Per-app data vault caps, measured on the serialized JSON. */
export const MAX_APP_DATA_BYTES = 256 * 1024;
export const MAX_APP_DATA_KEYS = 200;
/** Versions kept per app: v1 baseline + the active version + the newest ones. */
export const MAX_APP_VERSIONS = 20;

/**
 * Values that could not be written to `localStorage`. They are always newer than
 * whatever `localStorage` still holds for the same key, so reads check them first.
 */
const memory = new Map<string, string>();

function getLocalStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function readRaw(key: string): string | null {
  if (memory.has(key)) return memory.get(key)!;
  const ls = getLocalStorage();
  if (ls) {
    try {
      return ls.getItem(key);
    } catch {
      /* blocked */
    }
  }
  return null;
}

/** Returns `false` when the value could only be kept in memory (it will not survive a reload). */
function writeRaw(key: string, value: string): boolean {
  const ls = getLocalStorage();
  if (ls) {
    try {
      ls.setItem(key, value);
      memory.delete(key);
      return true;
    } catch {
      /* blocked or over quota: keep in memory instead */
    }
  }
  memory.set(key, value);
  return false;
}

function removeRaw(key: string): void {
  const ls = getLocalStorage();
  if (ls) {
    try {
      ls.removeItem(key);
    } catch {
      /* ignore */
    }
  }
  memory.delete(key);
}

function listRawKeys(prefix: string): string[] {
  const found = new Set<string>();
  const ls = getLocalStorage();
  if (ls) {
    try {
      for (let i = 0; i < ls.length; i += 1) {
        const key = ls.key(i);
        if (key && key.startsWith(prefix)) found.add(key);
      }
    } catch {
      /* ignore */
    }
  }
  for (const key of memory.keys()) {
    if (key.startsWith(prefix)) found.add(key);
  }
  return [...found];
}

function readJson(key: string): unknown {
  const raw = readRaw(key);
  if (raw === null) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** UTF-8 byte length of a string without relying on TextEncoder/Blob. */
export function utf8ByteLength(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      bytes += 4;
      i += 1;
    } else bytes += 3;
  }
  return bytes;
}

/* ---------------------------------- Apps ---------------------------------- */

function looksLikeToyApp(value: unknown): value is ToyApp {
  if (!isPlainObject(value)) return false;
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.currentVersion === 'number' &&
    Array.isArray(value.versions) &&
    isPlainObject(value.customization) &&
    isPlainObject(value.capabilities)
  );
}

export function loadApps(): ToyApp[] {
  const parsed = readJson(STORAGE_KEYS.apps);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(looksLikeToyApp);
}

/** Returns `false` when the vault only fits in memory (device storage full or blocked). */
export function saveApps(apps: ToyApp[]): boolean {
  return writeRaw(STORAGE_KEYS.apps, JSON.stringify(apps));
}

/** True when the app list is persisted to device storage rather than held in memory only. */
export function isAppVaultPersisted(): boolean {
  return !memory.has(STORAGE_KEYS.apps);
}

/**
 * Keeps at most `MAX_APP_VERSIONS` versions: the v1 baseline, the active version,
 * and the newest of the rest, so rapid evolving cannot exhaust the origin quota.
 */
export function capAppVersions(app: ToyApp): ToyApp {
  if (app.versions.length <= MAX_APP_VERSIONS) return app;
  const numbers = [...new Set(app.versions.map((v) => v.version))].sort((a, b) => a - b);
  const keep = new Set<number>([numbers[0]]);
  if (numbers.includes(app.currentVersion)) keep.add(app.currentVersion);
  for (let i = numbers.length - 1; i >= 0 && keep.size < MAX_APP_VERSIONS; i -= 1) keep.add(numbers[i]);
  return { ...app, versions: app.versions.filter((v) => keep.has(v.version)) };
}

/**
 * Upserts an app (replaces in place when the id exists, otherwise appends). Check
 * `isAppVaultPersisted()` afterwards to tell whether it reached device storage.
 */
export function saveApp(app: ToyApp): ToyApp[] {
  const capped = capAppVersions(app);
  const apps = loadApps();
  const index = apps.findIndex((candidate) => candidate.id === capped.id);
  if (index >= 0) apps[index] = capped;
  else apps.push(capped);
  saveApps(apps);
  return apps;
}

/** Removes an app and frees its isolated data vault. */
export function deleteApp(appId: string): ToyApp[] {
  const apps = loadApps().filter((app) => app.id !== appId);
  saveApps(apps);
  clearAppStorageData(appId);
  return apps;
}

/**
 * Time Machine rollback: switches `currentVersion` to any version on the
 * timeline. All versions are preserved so the user can jump forward again.
 */
export function rollbackAppVersion(appId: string, targetVersion: number): ToyApp | null {
  const apps = loadApps();
  const index = apps.findIndex((app) => app.id === appId);
  if (index < 0) return null;
  const app = apps[index];
  if (!app.versions.some((version) => version.version === targetVersion)) return null;
  const updated: ToyApp = { ...app, currentVersion: targetVersion, updatedAt: Date.now() };
  apps[index] = updated;
  saveApps(apps);
  return updated;
}

/* ------------------------- Per-app isolated data vault ------------------------- */

/** Returns a copy of the app's data. Null-prototype so odd keys like `__proto__` are plain data. */
export function getAppStorageData(appId: string): Record<string, unknown> {
  const parsed = readJson(appDataKey(appId));
  const data: Record<string, unknown> = Object.create(null);
  if (isPlainObject(parsed)) {
    for (const key of Object.keys(parsed)) data[key] = parsed[key];
  }
  return data;
}

/**
 * Returns `false` (and writes nothing) when the write would push the app past
 * `MAX_APP_DATA_KEYS` keys or `MAX_APP_DATA_BYTES` of JSON. A write that only fits
 * in memory (device storage full) is still accepted for this session.
 */
export function setAppStorageValue(appId: string, key: string, value: unknown): boolean {
  const data = getAppStorageData(appId);
  data[key] = value;
  if (Object.keys(data).length > MAX_APP_DATA_KEYS) return false;
  const json = JSON.stringify(data);
  if (utf8ByteLength(json) > MAX_APP_DATA_BYTES) return false;
  writeRaw(appDataKey(appId), json);
  return true;
}

export function removeAppStorageValue(appId: string, key: string): void {
  const data = getAppStorageData(appId);
  if (!(key in data)) return;
  delete data[key];
  if (Object.keys(data).length === 0) removeRaw(appDataKey(appId));
  else writeRaw(appDataKey(appId), JSON.stringify(data));
}

export function clearAppStorageData(appId: string): void {
  removeRaw(appDataKey(appId));
}

/** Bytes used by every version's HTML plus the app's stored data JSON. */
export function computeAppFootprintBytes(app: ToyApp): number {
  const htmlBytes = app.versions.reduce((sum, version) => sum + utf8ByteLength(version.html), 0);
  const raw = readRaw(appDataKey(app.id));
  return htmlBytes + (raw === null ? 0 : utf8ByteLength(raw));
}

/* ------------------------------ Preferences ------------------------------ */

export interface OsPreferences {
  wallpaper?: string;
  themeId?: string;
  creatorName?: string;
  viewMode?: 'grid' | 'list';
  defaultButtonLayout?: ButtonLayout;
  hapticsEnabled?: boolean;
  soundEnabled?: boolean;
  initialized?: boolean;
  studiosMigratedV2?: boolean;
  providerMigratedV2?: boolean;
  [key: string]: unknown;
}

export const DEFAULT_PREFERENCES: OsPreferences = {
  wallpaper: 'midnight-neon',
  themeId: 'midnight-neon',
  viewMode: 'grid',
  hapticsEnabled: true,
  soundEnabled: true,
};

export function loadPreferences(): OsPreferences {
  const parsed = readJson(STORAGE_KEYS.prefs);
  return isPlainObject(parsed) ? { ...DEFAULT_PREFERENCES, ...parsed } : { ...DEFAULT_PREFERENCES };
}

/** Merges a partial update into the stored preferences and returns the result. */
export function savePreferences(update: Partial<OsPreferences>): OsPreferences {
  const next = { ...loadPreferences(), ...update };
  writeRaw(STORAGE_KEYS.prefs, JSON.stringify(next));
  return next;
}

/* --------------------------- Generation provider --------------------------- */

const PROVIDER_MODES: ProviderMode[] = [
  'pollinations',
  'puter',
  'openrouter',
  'gemini',
  'claude',
  'openai',
  'ollama',
  'builtin-smart',
];

export const DEFAULT_PROVIDER_CONFIG: ProviderConfig = { mode: 'builtin-smart' };

function detectAutomatedTestEnvironment(): boolean {
  try {
    const env = (import.meta as { env?: Record<string, unknown> }).env;
    if (env?.VITEST || env?.MODE === 'test') return true;
  } catch {
    /* ignore */
  }
  if (typeof navigator !== 'undefined') {
    if (navigator.webdriver) return true;
    if (/jsdom/i.test(navigator.userAgent ?? '')) return true;
  }
  return false;
}

function detectBrowserOnline(): boolean {
  if (typeof navigator === 'undefined') return false;
  return navigator.onLine !== false;
}

/**
 * Computes the default AI generation provider when the user has not explicitly saved one:
 * - In automated test environments (Vitest / jsdom / Playwright webdriver) or when offline: `builtin-smart`.
 * - In a real online browser: prefers a configured `.env.local` provider key if present,
 *   otherwise defaults to keyless `pollinations` (Free Open AI · Zero Key).
 */
export function getDefaultProviderConfig(options?: {
  online?: boolean;
  isTestEnv?: boolean;
  env?: Record<string, string | boolean | undefined>;
}): ProviderConfig {
  const isTestEnv = options?.isTestEnv ?? detectAutomatedTestEnvironment();
  const online = options?.online ?? detectBrowserOnline();
  if (isTestEnv || !online) {
    return { ...DEFAULT_PROVIDER_CONFIG };
  }
  const envPreferred = getPreferredEnvProviderConfig(options?.env);
  if (envPreferred) return envPreferred;
  return { mode: 'pollinations', model: 'openai' };
}

/**
 * One-time migration for returning v1 users whose stored provider defaulted to `builtin-smart`
 * before keyless live AI shipped. Never runs in automated tests or offline sessions.
 */
export function migrateLegacyProviderIfNeeded(prefs: OsPreferences): OsPreferences {
  if (prefs.providerMigratedV2) return prefs;
  if (detectAutomatedTestEnvironment() || !detectBrowserOnline()) return prefs;
  const parsed = readJson(STORAGE_KEYS.provider);
  if (isPlainObject(parsed) && parsed.mode === 'builtin-smart') {
    saveProviderConfig(getDefaultProviderConfig({ online: true, isTestEnv: false }));
  }
  return savePreferences({ providerMigratedV2: true });
}

export function loadProviderConfig(): ProviderConfig {
  const parsed = readJson(STORAGE_KEYS.provider);
  if (!isPlainObject(parsed) || !PROVIDER_MODES.includes(parsed.mode as ProviderMode)) {
    return getDefaultProviderConfig();
  }
  const config: ProviderConfig = { mode: parsed.mode as ProviderMode };
  if (typeof parsed.endpoint === 'string') config.endpoint = parsed.endpoint;
  if (typeof parsed.model === 'string') config.model = parsed.model;
  if (typeof parsed.apiKey === 'string') config.apiKey = parsed.apiKey;
  return resolveEffectiveProviderConfig(config);
}

export function saveProviderConfig(config: ProviderConfig): void {
  writeRaw(STORAGE_KEYS.provider, JSON.stringify(config));
}

/* ---------------------------------- Reset ---------------------------------- */

/** Clean-slate wipe of all apps and every per-app data vault. Preferences are kept. */
export function resetVault(): void {
  removeRaw(STORAGE_KEYS.apps);
  for (const key of listRawKeys(STORAGE_KEYS.appDataPrefix)) removeRaw(key);
}
