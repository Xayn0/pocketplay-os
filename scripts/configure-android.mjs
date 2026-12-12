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

// 4. Launcher icons from public/icon.svg (optional; needs ImageMagick)
function generateIcons() {
  const svg = join(root, 'public/icon.svg');
  if (!existsSync(svg)) {
    log('icons: public/icon.svg not found, keeping Capacitor default launcher icons');
    return;
  }
  if (!existsSync(resDir)) {
    warn('icons: res/ directory missing, skipping');
    return;
  }
  const tool = ['magick', 'convert'].find(
    (cmd) => spawnSync(cmd, ['-version'], { stdio: 'ignore' }).status === 0,
  );
  if (!tool) {
    log('icons: ImageMagick not available, keeping Capacitor default launcher icons');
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

try {
  generateIcons();
} catch (err) {
  warn(`icons: ${err instanceof Error ? err.message : err} (continuing with defaults)`);
}

log('done');
