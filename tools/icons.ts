/**
 * Draws the installed game's icons (M11-02) from `public/favicon.svg`: `pnpm icons`. The maskable
 * and the Apple icon fill their square, because the system cuts their corners.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const PUBLIC = new URL('../public/', import.meta.url);
const PAPER = '#f4ecd8';
const ANT = readFileSync(new URL('favicon.svg', PUBLIC), 'utf8');

/** `fill`: how much of the side the drawing takes; the paper goes to the edges below 1. */
const ICONS = [
  { name: 'icon-192', side: 192, fill: 1 },
  { name: 'icon-512', side: 512, fill: 1 },
  { name: 'maskable-512', side: 512, fill: 0.8 },
  { name: 'apple-180', side: 180, fill: 0.9 },
] as const;

const browser = await chromium.launch();
for (const { name, side, fill } of ICONS) {
  const page = await browser.newPage({ viewport: { width: side, height: side } });
  const px = Math.round(side * fill);
  const ground = fill < 1 ? PAPER : 'transparent';
  await page.setContent(`<style>
    body { display: grid; place-items: center; height: 100vh; margin: 0; background: ${ground}; }
    svg { width: ${px}px; height: ${px}px; }
  </style>${ANT}`);
  const path = fileURLToPath(new URL(`icons/${name}.png`, PUBLIC));
  await page.screenshot({ path, omitBackground: true });
  await page.close();
}
await browser.close();
