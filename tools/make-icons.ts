/** Renders the PWA icons and the iPhone 15 splash screens from favicon.svg with Playwright's Chromium (as in Chapter 0). */
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const pub = fileURLToPath(new URL('../public/', import.meta.url));
const svg = readFileSync(pub + 'favicon.svg', 'utf8');
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
mkdirSync(pub + 'icons', { recursive: true });
mkdirSync(pub + 'splash', { recursive: true });
// square icons (iOS and Android round their corners themselves) fill the square with the background; the maskable
// one also shrinks the drawing into Android's circular safe zone (80% of the width), as the sparks reach the edge,
// while the background still runs to the edges
const square = svg.replace('rx="112"', 'rx="0"');
const shrunk = (k: number) => square.replace(/(<rect width="512" height="512" rx="0"[^>]*\/>)/, `$1<g transform="translate(${256 * (1 - k)} ${256 * (1 - k)}) scale(${k})">`)
  .replace('</svg>', '</g></svg>');
for (const [name, size, art, round] of [['icon-192.png', 192, svg, true], ['icon-512.png', 512, svg, true], ['icon-maskable-512.png', 512, shrunk(0.7), false],
  ['apple-touch-icon.png', 180, square, false]] as const) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;width:${size}px;height:${size}px">${art.replace('<svg ', '<svg width="100%" height="100%" style="display:block" ')}</body></html>`);
  await page.screenshot({ path: `${pub}icons/${name}`, omitBackground: round });
}
// iOS splash screens: iPhone 15 / 15 Pro and 15 Plus / Pro Max; the app opens in the default neon theme whatever the
// device's mode, so both files have its near-black background
const splash = await browser.newPage({ deviceScaleFactor: 3 });
for (const [w, h] of [[393, 852], [430, 932]]) {
  for (const [mode, bg] of [['light', '#09090f'], ['dark', '#09090f']]) {
    await splash.setViewportSize({ width: w, height: h });
    await splash.setContent(`<html><body style="margin:0;background:${bg};display:grid;place-items:center;width:${w}px;height:${h}px">
      <div style="width:96px;height:96px">${svg.replace('<svg ', '<svg width="100%" height="100%" ')}</div></body></html>`);
    await splash.screenshot({ path: `${pub}splash/splash-${w}x${h}-${mode}.png` });
  }
}
await browser.close();
console.log('icons written');
