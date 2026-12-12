// Renders public/icon.svg to crisp raster PNG launcher icons using Playwright Chromium.
// Usage: node scripts/render-icons.mjs  (writes public/icon-192.png and public/icon-512.png)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const svgPath = join(root, 'public/icon.svg');
const SIZES = [192, 512];

const svg = readFileSync(svgPath, 'utf8');
const dataUri = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;

const browser = await chromium.launch();
try {
  for (const size of SIZES) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await page.setContent(
      `<!doctype html><html><head><style>html,body{margin:0;padding:0;background:transparent}` +
        `img{display:block;width:${size}px;height:${size}px}</style></head>` +
        `<body><img id="icon" src="${dataUri}" width="${size}" height="${size}"></body></html>`,
    );
    await page.waitForFunction(() => {
      const img = document.getElementById('icon');
      return img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0;
    });
    const png = await page.screenshot({
      type: 'png',
      omitBackground: true,
      clip: { x: 0, y: 0, width: size, height: size },
    });
    const out = join(root, `public/icon-${size}.png`);
    writeFileSync(out, png);
    console.log(`[render-icons] wrote public/icon-${size}.png (${png.length} bytes)`);
    await page.close();
  }
} finally {
  await browser.close();
}
