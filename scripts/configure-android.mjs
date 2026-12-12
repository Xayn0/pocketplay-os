// Post-`npx cap add android` hardening for the generated Android project.
// Idempotent: safe to run on every CI build. Never crashes on a missing optional piece.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const androidDir = join(root, 'android');
const resDir = join(androidDir, 'app/src/main/res');
const manifestPath = join(androidDir, 'app/src/main/AndroidManifest.xml');

const APP_NAME = 'PocketPlay OS';
const DARK = '#090d1a';

// Permissions that must never ship in this app.
const FORBIDDEN_PERMISSIONS = [
  'READ_CONTACTS', 'WRITE_CONTACTS', 'GET_ACCOUNTS',
  'READ_SMS', 'SEND_SMS', 'RECEIVE_SMS', 'RECEIVE_MMS', 'RECEIVE_WAP_PUSH',
  'READ_CALL_LOG', 'WRITE_CALL_LOG', 'READ_PHONE_STATE', 'CALL_PHONE',
  'ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'ACCESS_BACKGROUND_LOCATION',
  'RECORD_AUDIO', 'CAMERA',
  'READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE', 'MANAGE_EXTERNAL_STORAGE',
  'BIND_ACCESSIBILITY_SERVICE', 'SYSTEM_ALERT_WINDOW',
];

const log = (msg) => console.log(`[configure-android] ${msg}`);
const warn = (msg) => console.warn(`[configure-android] WARN: ${msg}`);

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\:]/g, '\\$&');

function edit(path, label, transform) {
  if (!existsSync(path)) {
    warn(`${label}: ${path} not found, skipping`);
    return;
  }
  const before = readFileSync(path, 'utf8');
  const after = transform(before);
  if (after === before) {
    log(`${label}: already up to date`);
  } else {
    writeFileSync(path, after);
    log(`${label}: updated`);
  }
}

// Set (or add) an attribute on the first occurrence of <tag ...>.
function setTagAttribute(xml, tag, attr, value) {
  const m = xml.match(new RegExp('<' + escapeRe(tag) + '\\b[^>]*>'));
  if (!m) return xml;
  const attrRe = new RegExp('\\s' + escapeRe(attr) + '="[^"]*"');
  const open = attrRe.test(m[0])
    ? m[0].replace(attrRe, () => ` ${attr}="${value}"`)
    : m[0].replace(/\s*(\/?)>$/, (_, slash) => ` ${attr}="${value}"${slash}>`);
  return xml.replace(m[0], () => open);
}

// Set (or add) <item name="..."> inside <style name="styleName">.
function setStyleItem(xml, styleName, itemName, value) {
  const styleRe = new RegExp('(<style\\s+name="' + escapeRe(styleName) + '"[^>]*>)([\\s\\S]*?)(</style>)');
  const m = xml.match(styleRe);
  if (!m) return xml;
  const itemRe = new RegExp('<item\\s+name="' + escapeRe(itemName) + '">[^<]*</item>');
  const item = `<item name="${itemName}">${value}</item>`;
  const body = itemRe.test(m[2])
    ? m[2].replace(itemRe, () => item)
    : `${m[2].replace(/\s*$/, '')}\n        ${item}\n    `;
  return xml.replace(styleRe, () => `${m[1]}${body}${m[3]}`);
}

if (!existsSync(androidDir)) {
  warn('android/ directory not found; run `npx cap add android` first. Nothing to configure.');
  process.exit(0);
}

// 1. App name
edit(join(resDir, 'values/strings.xml'), 'strings.xml', (xml) => {
  let out = xml;
  for (const key of ['app_name', 'title_activity_main']) {
    out = out.replace(
      new RegExp('(<string\\s+name="' + key + '">)[^<]*(</string>)'),
      (_, open, close) => `${open}${APP_NAME}${close}`,
    );
  }
  return out;
});

// 2. Dark theme / status bar
edit(join(resDir, 'values/styles.xml'), 'styles.xml', (xml) => {
  let out = xml;
  for (const style of ['AppTheme', 'AppTheme.NoActionBar']) {
    out = setStyleItem(out, style, 'android:statusBarColor', DARK);
    out = setStyleItem(out, style, 'android:navigationBarColor', DARK);
    out = setStyleItem(out, style, 'android:windowBackground', DARK);
  }
  return out;
});

// 3. Manifest: HTTPS only, minimal permissions, resizable (Android 16 / API 36 large-screen rules)
edit(manifestPath, 'AndroidManifest.xml', (xml) => {
  let out = xml;
  out = setTagAttribute(out, 'application', 'android:usesCleartextTraffic', 'false');
  out = setTagAttribute(out, 'application', 'android:resizeableActivity', 'true');
  out = setTagAttribute(out, 'application', 'android:allowBackup', 'false');
  out = setTagAttribute(out, 'application', 'android:networkSecurityConfig', '@xml/network_security_config');
  // Activities must not opt out of resizing or lock orientation.
  out = out.replace(/\s+android:screenOrientation="[^"]*"/g, '');
  out = out.replace(/\s+android:resizeableActivity="false"/g, ' android:resizeableActivity="true"');

  const names = FORBIDDEN_PERMISSIONS.join('|');
  const permRe = new RegExp(
    '[ \\t]*<uses-permission\\b[^>]*android:name="android\\.permission\\.(?:' + names + ')"[^>]*/>[ \\t]*\\r?\\n?',
    'g',
  );
  const stripped = out.replace(permRe, '');
  if (stripped !== out) log('removed dangerous permissions from manifest');
  out = stripped;

  if (!out.includes('android.permission.INTERNET')) {
    out = out.replace(
      '</manifest>',
      () => '    <uses-permission android:name="android.permission.INTERNET" />\n</manifest>',
    );
  }
  return out;
});

// 3b. Network security: HTTPS everywhere, cleartext only to the on-device Ollama
//     endpoint (localhost / 127.0.0.1). Referenced from <application> above.
const NETWORK_SECURITY_CONFIG = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <base-config cleartextTrafficPermitted="false" />
    <domain-config cleartextTrafficPermitted="true">
        <domain includeSubdomains="false">localhost</domain>
        <domain includeSubdomains="false">127.0.0.1</domain>
    </domain-config>
</network-security-config>
`;
if (existsSync(resDir)) {
  const written = writeIfChanged(join(resDir, 'xml/network_security_config.xml'), NETWORK_SECURITY_CONFIG);
  log(`network_security_config.xml: ${written ? 'updated' : 'already up to date'}`);
} else {
  warn('network_security_config.xml: res/ directory missing, skipping');
}

// 4. Launcher icons: prefer the pre-rendered PNGs (public/icon-512.png, public/icon-192.png);
//    fall back to ImageMagick + public/icon.svg only when no valid PNG exists.
const MIPMAP_DENSITIES = ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'];
const ICON_CANDIDATES = ['public/icon-512.png', 'public/icon-192.png'];
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Writes a file only when its content changes; returns true when written. */
function writeIfChanged(file, content) {
  mkdirSync(dirname(file), { recursive: true });
  if (existsSync(file)) {
    const next = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
    if (readFileSync(file).equals(next)) return false;
  }
  writeFileSync(file, content);
  return true;
}

function findPngIcon() {
  for (const candidate of ICON_CANDIDATES) {
    const full = join(root, candidate);
    if (!existsSync(full)) continue;
    const bytes = readFileSync(full);
    if (bytes.subarray(0, 8).equals(PNG_SIGNATURE)) return { path: candidate, bytes };
    warn(`icons: ${candidate} is not a valid PNG, skipping`);
  }
  return null;
}

function installPngIcons(source) {
  log(`icons: using ${source.path}`);
  let changed = 0;
  for (const density of MIPMAP_DENSITIES) {
    for (const name of ['ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png']) {
      if (writeIfChanged(join(resDir, `mipmap-${density}`, name), source.bytes)) changed += 1;
    }
  }
  // Adaptive icon on the dark launcher background; the foreground is inset 16% so the
  // artwork survives the mask.
  const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground>
        <inset android:drawable="@mipmap/ic_launcher_foreground" android:inset="16%"/>
    </foreground>
</adaptive-icon>
`;
  for (const name of ['ic_launcher.xml', 'ic_launcher_round.xml']) {
    if (writeIfChanged(join(resDir, 'mipmap-anydpi-v26', name), adaptive)) changed += 1;
  }
  const launcherBg = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">${DARK}</color>
</resources>
`;
  if (writeIfChanged(join(resDir, 'values/ic_launcher_background.xml'), launcherBg)) changed += 1;
  log(`icons: ${changed} file(s) written from ${source.path}`);
}

function generateIconsWithImageMagick() {
  const svg = join(root, 'public/icon.svg');
  if (!existsSync(svg)) {
    log('icons: no PNG icons or public/icon.svg found, keeping Capacitor default launcher icons');
    return;
  }
  const tool = ['magick', 'convert'].find(
    (cmd) => spawnSync(cmd, ['-version'], { stdio: 'ignore' }).status === 0,
  );
  if (!tool) {
    log('icons: no PNG icons and ImageMagick not available, keeping Capacitor default launcher icons');
    return;
  }
  const densities = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
  let ok = 0;
  for (const [density, size] of Object.entries(densities)) {
    const dir = join(resDir, `mipmap-${density}`);
    mkdirSync(dir, { recursive: true });
    // Adaptive-icon foreground is a 108dp canvas (2.25x the legacy size) with a 66% safe zone.
    const canvas = Math.round(size * 2.25);
    const inner = Math.round(canvas * 0.6);
    const jobs = {
      'ic_launcher.png': [`${size}x${size}`, `${size}x${size}`],
      'ic_launcher_round.png': [`${size}x${size}`, `${size}x${size}`],
      'ic_launcher_foreground.png': [`${inner}x${inner}`, `${canvas}x${canvas}`],
    };
    for (const [name, [resize, extent]] of Object.entries(jobs)) {
      const res = spawnSync(
        tool,
        [
          '-background', 'none', '-density', '384', svg,
          '-resize', resize, '-gravity', 'center', '-extent', extent,
          join(dir, name),
        ],
        { stdio: 'ignore' },
      );
      if (res.status === 0) ok += 1;
    }
  }
  log(`icons: generated ${ok} launcher PNGs from public/icon.svg via ${tool}`);
}

function generateIcons() {
  if (!existsSync(resDir)) {
    warn('icons: res/ directory missing, skipping');
    return;
  }
  const png = findPngIcon();
  if (png) installPngIcons(png);
  else generateIconsWithImageMagick();
}

try {
  generateIcons();
} catch (err) {
  warn(`icons: ${err instanceof Error ? err.message : err} (continuing with defaults)`);
}

log('done');
