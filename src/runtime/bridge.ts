import type { ToyApp, ToyCapabilities, ToyVersion } from '../types/os';
import { getAppStorageData, removeAppStorageValue, setAppStorageValue } from './storage';

/**
 * Sandbox bridge between the host OS and mini-apps.
 *
 * Mini-apps run in `<iframe sandbox="allow-scripts allow-downloads">` WITHOUT
 * `allow-same-origin`, so they have an opaque origin: `postMessage` must target
 * `'*'`, and the host authenticates messages by checking `event.source`
 * against the iframe's `contentWindow` plus the `appId` carried by every message.
 */

export const BRIDGE_CHANNEL = 'pocketplay-bridge';
export const BRIDGE_REPLY_CHANNEL = 'pocketplay-bridge-reply';

export const SANDBOX_CSP =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none';";

export const VIEWPORT_META =
  '<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">';

const MAX_KEY_LENGTH = 200;
const MAX_VALUE_JSON_LENGTH = 1_000_000;
const MAX_TEXT_LENGTH = 280;

export type HapticStyle = 'light' | 'medium' | 'heavy';

/* ------------------------------ Client-side SDK ------------------------------ */

const SDK_TEMPLATE = `(function () {
  var CFG = __PP_CONFIG__;
  var CHANNEL = 'pocketplay-bridge';
  var REPLY_CHANNEL = 'pocketplay-bridge-reply';
  var STANDALONE = CFG.standalone === true;
  var pending = {};
  var seq = 0;
  var mem = new Map();

  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function post(type, payload, requestId, method) {
    if (STANDALONE) return;
    try {
      window.parent.postMessage({ channel: CHANNEL, appId: CFG.appId, type: type, method: method, requestId: requestId, payload: payload }, '*');
    } catch (e) {}
  }
  function describe(err) {
    if (err && typeof err === 'object') {
      var msg = err.message ? String(err.message) : String(err);
      return err.stack ? msg + '\\n' + String(err.stack) : msg;
    }
    return String(err);
  }
  function reportError(err) {
    var text = describe(err).slice(0, 2000);
    post('runtime-error', text);
    if (STANDALONE && window.console) console.error('[PocketPlay]', text);
  }

  window.addEventListener('message', function (ev) {
    if (ev.source !== window.parent) return;
    var d = ev.data;
    if (!d || d.channel !== REPLY_CHANNEL) return;
    var p = pending[d.requestId];
    if (!p) return;
    delete pending[d.requestId];
    clearTimeout(p.timer);
    if (d.ok) p.resolve(d.result);
    else p.reject(new Error(d.error || 'PocketPlay bridge error'));
  });

  function rpc(method, payload) {
    return new Promise(function (resolve, reject) {
      var id = 'r' + (++seq);
      var timer = setTimeout(function () {
        delete pending[id];
        reject(new Error('PocketPlay bridge timed out: ' + method));
      }, 8000);
      pending[id] = { resolve: resolve, reject: reject, timer: timer };
      post('rpc', payload, id, method);
    });
  }

  var storage = {
    get: function (key) {
      if (STANDALONE) return Promise.resolve(mem.has(String(key)) ? clone(mem.get(String(key))) : null);
      return rpc('storage.get', { key: key });
    },
    set: function (key, value) {
      if (STANDALONE) { mem.set(String(key), value === undefined ? null : clone(value)); return Promise.resolve(); }
      return rpc('storage.set', { key: key, value: value }).then(function () {});
    },
    remove: function (key) {
      if (STANDALONE) { mem.delete(String(key)); return Promise.resolve(); }
      return rpc('storage.remove', { key: key }).then(function () {});
    },
    keys: function () {
      if (STANDALONE) return Promise.resolve(Array.from(mem.keys()));
      return rpc('storage.keys', {});
    }
  };

  var haptics = {
    impact: function (style) {
      var s = style === 'light' || style === 'heavy' ? style : 'medium';
      if (STANDALONE) {
        try { if (navigator.vibrate) navigator.vibrate(s === 'light' ? 8 : s === 'heavy' ? 30 : 16); } catch (e) {}
        return;
      }
      post('haptic', { style: s });
    }
  };

  function toast(message) {
    var text = String(message).slice(0, 280);
    if (!STANDALONE) { post('toast', { message: text }); return; }
    try {
      var el = document.createElement('div');
      el.textContent = text;
      el.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);max-width:80vw;padding:10px 16px;border-radius:999px;background:rgba(15,23,42,.92);color:#f8fafc;font:14px system-ui,sans-serif;z-index:2147483647;pointer-events:none';
      (document.body || document.documentElement).appendChild(el);
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2200);
    } catch (e) {}
  }

  var api = {
    storage: Object.freeze(storage),
    haptics: Object.freeze(haptics),
    toast: toast,
    theme: Object.freeze({ get: function () { return clone(CFG.theme); } }),
    layout: Object.freeze({ get: function () { return clone(CFG.layout); } }),
    reportError: reportError
  };
  try {
    Object.defineProperty(window, 'PocketPlay', { value: Object.freeze(api), writable: false, configurable: false });
  } catch (e) {
    window.PocketPlay = api;
  }

  window.addEventListener('error', function (ev) {
    var where = ev && ev.filename ? ' (' + ev.filename + ':' + ev.lineno + ':' + ev.colno + ')' : '';
    post('runtime-error', String((ev && ev.message) || (ev && ev.error) || 'Unknown error') + where);
  });
  window.addEventListener('unhandledrejection', function (ev) {
    post('runtime-error', 'Unhandled promise rejection: ' + describe(ev && ev.reason).slice(0, 2000));
  });
})();`;

/** Safe to embed inside an inline `<script>`: no `</script>` breakout, no JS line terminators. */
function toInlineJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export interface PocketPlaySdkOptions {
  /** Standalone mode keeps everything local (in-memory Map) instead of talking to a host. */
  standalone?: boolean;
}

/** Builds the inline `window.PocketPlay` SDK script (source only, no `<script>` wrapper). */
export function buildPocketPlaySdkScript(app: ToyApp, options: PocketPlaySdkOptions = {}): string {
  const { customization } = app;
  const config = {
    appId: app.id,
    standalone: options.standalone === true,
    theme: customization.palette,
    layout: {
      buttonLayout: customization.buttonLayout,
      creatorName: customization.creatorName,
      customModes: customization.customModes,
    },
  };
  return SDK_TEMPLATE.replace('__PP_CONFIG__', () => toInlineJson(config));
}

/** Inserts markup at the very start of `<head>`, creating the document shell when missing. */
export function injectHeadMarkup(html: string, markup: string): string {
  const headOpen = /<head\b[^>]*>/i.exec(html);
  if (headOpen) {
    const at = headOpen.index + headOpen[0].length;
    return html.slice(0, at) + markup + html.slice(at);
  }
  const htmlOpen = /<html\b[^>]*>/i.exec(html);
  if (htmlOpen) {
    const at = htmlOpen.index + htmlOpen[0].length;
    return `${html.slice(0, at)}<head>${markup}</head>${html.slice(at)}`;
  }
  const content = html.replace(/^\s*<!doctype[^>]*>/i, '');
  return `<!doctype html><html lang="en"><head>${markup}</head>${
    /<body\b/i.test(content) ? content : `<body>${content}</body>`
  }</html>`;
}

function pickVersion(app: ToyApp, version?: ToyVersion): ToyVersion | undefined {
  return (
    version ??
    app.versions.find((candidate) => candidate.version === app.currentVersion) ??
    app.versions[app.versions.length - 1]
  );
}

/**
 * Builds the `srcdoc` for the sandboxed iframe: strict CSP + viewport + the
 * `window.PocketPlay` SDK and global error forwarders, ahead of the app's own HTML.
 */
export function buildSandboxedSrcDoc(app: ToyApp, version?: ToyVersion): string {
  const html = pickVersion(app, version)?.html ?? '<!doctype html><html><head></head><body></body></html>';
  const markup =
    `<meta http-equiv="Content-Security-Policy" content="${SANDBOX_CSP}">` +
    VIEWPORT_META +
    `<script>${buildPocketPlaySdkScript(app)}</script>`;
  return injectHeadMarkup(html, markup);
}

/* --------------------------------- Host side --------------------------------- */

export interface BridgeStorageAdapter {
  get: (key: string) => unknown;
  set: (key: string, value: unknown) => void;
  remove: (key: string) => void;
  keys: () => string[];
}

export interface HostBridgeOptions {
  appId: string;
  capabilities: ToyCapabilities;
  getTargetWindow: () => Window | null;
  storageAdapter?: BridgeStorageAdapter;
  onToast?: (message: string) => void;
  onHaptic?: (style: HapticStyle) => void;
  onRuntimeError?: (error: string) => void;
}

/** Default adapter: strictly namespaced per `appId` inside the App Vault. */
export function createAppStorageAdapter(appId: string): BridgeStorageAdapter {
  return {
    get: (key) => getAppStorageData(appId)[key],
    set: (key, value) => setAppStorageValue(appId, key, value),
    remove: (key) => removeAppStorageValue(appId, key),
    keys: () => Object.keys(getAppStorageData(appId)),
  };
}

function errorText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && typeof (value as { message?: unknown }).message === 'string') {
    return (value as { message: string }).message;
  }
  return 'Unknown runtime error';
}

/**
 * Returns a `message` listener for one mini-app iframe. Messages are accepted only
 * when they come from the iframe's window (when known), on the bridge channel, and
 * carry this app's id. Capabilities are enforced here, never in the iframe.
 */
export function createHostBridgeHandler(options: HostBridgeOptions): (event: MessageEvent) => void {
  const { appId, capabilities, getTargetWindow } = options;
  const adapter = options.storageAdapter ?? createAppStorageAdapter(appId);

  return (event: MessageEvent): void => {
    const target = getTargetWindow();
    if (target && event.source !== target) return;

    const data = event.data as Record<string, unknown> | null | undefined;
    if (!data || typeof data !== 'object') return;
    if (data.channel !== BRIDGE_CHANNEL || data.appId !== appId) return;

    const payload = (
      data.payload && typeof data.payload === 'object' ? data.payload : {}
    ) as Record<string, unknown>;

    switch (data.type) {
      case 'runtime-error':
        options.onRuntimeError?.(errorText(data.payload).slice(0, 2000));
        return;
      case 'toast':
        if (typeof payload.message === 'string') {
          options.onToast?.(payload.message.slice(0, MAX_TEXT_LENGTH));
        }
        return;
      case 'haptic': {
        if (!capabilities.haptics) return;
        const style: HapticStyle =
          payload.style === 'light' || payload.style === 'heavy' ? payload.style : 'medium';
        options.onHaptic?.(style);
        return;
      }
      case 'rpc': {
        const requestId = data.requestId;
        if (typeof requestId !== 'string' && typeof requestId !== 'number') return;
        const replyWindow = (event.source ?? target) as Window | null;
        const reply = (message: Record<string, unknown>): void => {
          try {
            replyWindow?.postMessage({ channel: BRIDGE_REPLY_CHANNEL, requestId, ...message }, '*');
          } catch {
            /* iframe went away */
          }
        };
        try {
          reply({ ok: true, result: runStorageRpc(String(data.method), payload) });
        } catch (error) {
          reply({ ok: false, error: error instanceof Error ? error.message : 'Bridge call failed' });
        }
        return;
      }
      default:
        return;
    }
  };

  function runStorageRpc(method: string, payload: Record<string, unknown>): unknown {
    if (!method.startsWith('storage.')) throw new Error(`Unknown bridge method: ${method}`);
    if (!capabilities.storage) throw new Error('Storage capability is disabled for this app');

    if (method === 'storage.keys') return adapter.keys();

    const key = payload.key;
    if (typeof key !== 'string' || key.length === 0 || key.length > MAX_KEY_LENGTH) {
      throw new Error('Storage key must be a non-empty string up to 200 characters');
    }
    switch (method) {
      case 'storage.get': {
        const value = adapter.get(key);
        return value === undefined ? null : value;
      }
      case 'storage.set': {
        if (payload.value === undefined) {
          adapter.remove(key);
          return null;
        }
        const json = JSON.stringify(payload.value);
        if (json === undefined || json.length > MAX_VALUE_JSON_LENGTH) {
          throw new Error('Storage value is too large or not serializable');
        }
        adapter.set(key, payload.value);
        return null;
      }
      case 'storage.remove':
        adapter.remove(key);
        return null;
      default:
        throw new Error(`Unknown bridge method: ${method}`);
    }
  }
}
