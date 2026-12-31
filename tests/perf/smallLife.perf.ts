import { mkdirSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

/**
 * The forest's small animals and what falls and drifts there (MV-03), to
 * perf-results/smallLife/, for looking at by eye.
 *
 * Run: `pnpm test:perf smallLife` (needs Google Chrome installed).
 */
const OUT_DIR = 'perf-results/smallLife';
/** Till the camera is there and they have come (ms). */
const COMES_MS = 3_200;

const click = (page: Page, id: string) =>
  page.getByTestId(id).evaluate((button: HTMLElement) => button.click());

/** Each light and weather, and who is about in it. */
const SCENES = [
  {
    name: 'noon',
    set: ['debug-season-summer', 'debug-weather-clear', 'debug-time-noon'],
    small: ['butterfly', 'bumblebee', 'bee', 'dragonfly', 'woodlice', 'springtails', 'bushCricket'],
  },
  {
    name: 'rain',
    set: ['debug-season-summer', 'debug-weather-rain', 'debug-time-morning'],
    small: ['earthworm', 'millipede', 'snail'],
  },
  {
    name: 'dusk',
    set: ['debug-season-summer', 'debug-weather-clear', 'debug-time-dusk'],
    small: ['midges'],
  },
  {
    name: 'night',
    set: ['debug-season-summer', 'debug-weather-clear', 'debug-time-midnight'],
    small: ['firefly'],
  },
  {
    name: 'autumn',
    set: ['debug-season-autumn', 'debug-weather-clear', 'debug-time-morning'],
    small: ['springtails', 'woodlice'],
  },
] as const;

for (const { name, set, small } of SCENES) {
  test(`pictures of the small life, ${name}`, async ({ page }) => {
    mkdirSync(OUT_DIR, { recursive: true });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() =>
      localStorage.setItem(
        'hangyavilag.settings',
        JSON.stringify({ quality: 'medium', qualityFrom: 'player', sparing: false }),
      ),
    );
    await page.goto('/?debug&seed=42&phase=established&nest=ready&difficulty=normal&ants=60');
    await expect(page.getByTestId('debug-weather')).toBeVisible({ timeout: 60_000 });
    for (const id of set) await click(page, id);
    await page.waitForTimeout(COMES_MS * 2);
    const shot = (id: string) => page.screenshot({ path: `${OUT_DIR}/${name}-${id}.png` });
    await shot('overview');
    // What falls and drifts comes by now and then.
    for (let k = 0; k < 6; k++) {
      await page.waitForTimeout(1_300);
      await shot(`air-${k}`);
    }
    for (const kind of small) {
      await click(page, `debug-small-${kind}`);
      await page.waitForTimeout(COMES_MS);
      await shot(kind);
      await page.waitForTimeout(700);
      await shot(`${kind}-2`);
    }
    expect(errors).toEqual([]);
  });
}
