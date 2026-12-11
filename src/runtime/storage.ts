import type { ButtonLayout, ProviderConfig, ProviderMode, ToyApp } from '../types/os';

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

const memory = new Map<string, string>();

function getLocalStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function readRaw(key: string): string | null {
  const ls = getLocalStorage();
  if (ls) {
    try {
      const value = ls.getItem(key);
      if (value !== null) return value;
    } catch {
      /* fall through to memory */
    }
  }
  return memory.get(key) ?? null;
}

function writeRaw(key: string, value: string): void {
  const ls = getLocalStorage();
  if (ls) {
    try {
      ls.setItem(key, value);
      memory.delete(key);
      return;
    } catch {
      /* blocked or over quota: keep in memory instead */
    }
  }
  memory.set(key, value);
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

export function saveApps(apps: ToyApp[]): void {
  writeRaw(STORAGE_KEYS.apps, JSON.stringify(apps));
}

/** Upserts an app (replaces in place when the id exists, otherwise appends). */
export function saveApp(app: ToyApp): ToyApp[] {
  const apps = loadApps();
  const index = apps.findIndex((candidate) => candidate.id === app.id);
  if (index >= 0) apps[index] = app;
  else apps.push(app);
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

export function setAppStorageValue(appId: string, key: string, value: unknown): void {
  const data = getAppStorageData(appId);
  data[key] = value;
  writeRaw(appDataKey(appId), JSON.stringify(data));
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

const PROVIDER_MODES: ProviderMode[] = ['builtin-smart', 'ollama', 'gemini', 'claude', 'openai'];

export const DEFAULT_PROVIDER_CONFIG: ProviderConfig = { mode: 'builtin-smart' };

export function loadProviderConfig(): ProviderConfig {
  const parsed = readJson(STORAGE_KEYS.provider);
  if (!isPlainObject(parsed) || !PROVIDER_MODES.includes(parsed.mode as ProviderMode)) {
    return { ...DEFAULT_PROVIDER_CONFIG };
  }
  const config: ProviderConfig = { mode: parsed.mode as ProviderMode };
  if (typeof parsed.endpoint === 'string') config.endpoint = parsed.endpoint;
  if (typeof parsed.model === 'string') config.model = parsed.model;
  if (typeof parsed.apiKey === 'string') config.apiKey = parsed.apiKey;
  return config;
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
