// Renders the app icon in every size the site needs, from the one mark below.
//   NODE_PATH=$(npm root -g) node tools/build-icons.mjs
//
// The mark: two plain cards, fanned, on a near-black square. Quiet on a home screen.

import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

/** full: fill the whole square (iOS and Android round the corners) · k: scale (maskable safe area) */
export function mark({ full = false, k = 1 } = {}) {
  const rx = full ? 0 : 14;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="${rx}" fill="#16181a"/>
  <g transform="translate(32 32) scale(${k}) translate(-32 -32)">
    <g transform="rotate(-12 32 40)"><rect x="15" y="13" width="23" height="33" rx="3.5" fill="#2b2f33" stroke="#3d4247" stroke-width="1"/></g>
    <g transform="rotate(10 32 40)"><rect x="26" y="15" width="23" height="33" rx="3.5" fill="#eceae4"/>
    <text x="30.5" y="25" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="8" fill="#1c1e20">A</text>
    <path d="M37.5 31.5c-2.6 2.9-5 4.4-5 6.6 0 1.5 1.1 2.5 2.4 2.5 1 0 1.8-.6 2.2-1.3-.1 1.4-.6 2.6-1.4 3.2h3.6c-.8-.6-1.3-1.8-1.4-3.2.4.7 1.2 1.3 2.2 1.3 1.3 0 2.4-1 2.4-2.5 0-2.2-2.4-3.7-5-6.6z" fill="#1c1e20"/></g>
  </g>
</svg>`;
}

const ROOT = new URL("../", import.meta.url);
const pngs = {
  "icons/apple-touch-icon.png": [180, mark({ full: true })],
  "icons/icon-192.png": [192, mark()],
  "icons/icon-512.png": [512, mark()],
  "icons/icon-maskable-512.png": [512, mark({ full: true, k: 0.8 })],
};

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  writeFileSync(new URL("favicon.svg", ROOT), mark().replace(/\n\s*/g, ""));
  const { chromium } = require("playwright");
  const browser = await chromium.launch();
  for (const [file, [size, svg]] of Object.entries(pngs)) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace("<svg ", `<svg width="${size}" height="${size}" style="display:block" `)}</body></html>`);
    await page.screenshot({ path: new URL(file, ROOT).pathname, omitBackground: true });
    await page.close();
    console.log(file, size);
  }
  await browser.close();
}
