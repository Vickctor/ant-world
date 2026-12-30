import { mkdirSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

/**
 * The robin's visit (MV-01, ADR-0170): what one drawing of the clearing costs with and without
 * it, and pictures of it, to perf-results/bird/, for looking at by eye.
 *
 * Run: `pnpm test:perf bird` (needs Google Chrome installed); `-g pictures` takes only those.
 */
const OUT_DIR = 'perf-results/bird';
/** Drawings in a frame, so that the GPU's work takes most of it (ADR-0014). */
const REPEAT = 12;
const MEASURE_MS = 2_000;
/** It has landed, and the camera is there. */
const LANDED_MS = 3_500;
const PICTURES = 10;
const APART_MS = 1_200;

const click = (page: Page, id: string) =>
  page.getByTestId(id).evaluate((button: HTMLElement) => button.click());

async function openGame(page: Page, tier: string, repeat: number, ants = 100): Promise<void> {
  await page.addInitScript(
    (quality) =>
      localStorage.setItem(
        'hangyavilag.settings',
        JSON.stringify({ quality, qualityFrom: 'player', sparing: false }),
      ),
    tier,
  );
  await page.goto(
    `/?debug&seed=42&phase=established&nest=ready&difficulty=normal&ants=${ants}&repeat=${repeat}`,
  );
  await expect(page.getByTestId('debug-weather')).toBeVisible({ timeout: 60_000 });
  for (const id of ['debug-weather-clear', 'debug-time-noon']) await click(page, id);
}

/** The middle time of one drawing (ms): the frames' own times, of which many callbacks share one. */
async function drawingMs(page: Page): Promise<number> {
  const frame = await page.evaluate(async (forMs) => {
    const gaps: number[] = [];
    const next = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
    const from = await next();
    for (let last = from; last - from < forMs; ) {
      const now = await next();
      if (now > last) gaps.push(now - last);
      last = now;
    }
    return gaps.sort((a, b) => a - b)[gaps.length >> 1] ?? Number.NaN;
  }, MEASURE_MS);
  return frame / REPEAT;
}

async function callBird(page: Page): Promise<void> {
  await click(page, 'debug-bird');
  await expect(page.getByTestId('sighting-mark')).toBeAttached();
  await click(page, 'sighting-mark');
  await page.waitForTimeout(LANDED_MS);
}

for (const tier of ['low', 'medium', 'high'] as const) {
  test(`the cost of the robin, ${tier}`, async ({ page }) => {
    await openGame(page, tier, REPEAT);
    await callBird(page);
    const withIt = await drawingMs(page);
    // The same view once it has gone: only the bird differs.
    await click(page, 'speed-20');
    await expect(page.getByTestId('sighting-mark')).not.toBeAttached({ timeout: 30_000 });
    await click(page, 'speed-1');
    const without = await drawingMs(page);
    process.stdout.write(
      `${tier}: ${without.toFixed(2)} ms a drawing, ${withIt.toFixed(2)} ms with the robin\n`,
    );
  });
}

test('pictures of the robin', async ({ page }) => {
  mkdirSync(OUT_DIR, { recursive: true });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openGame(page, 'medium', 1);
  await callBird(page);
  // It stands in the middle, its body over the place looked at.
  await page.mouse.click(960, 410);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT_DIR}/screen.png` });
  await page.addStyleTag({
    content: 'body * { visibility: hidden !important; } canvas { visibility: visible !important; }',
  });
  for (let k = 0; k < PICTURES; k++) {
    await page.screenshot({ path: `${OUT_DIR}/${String(k).padStart(2, '0')}.png` });
    await page.waitForTimeout(APART_MS);
  }
  expect(errors).toEqual([]);
});

test('pictures of the hungry robin', async ({ page }) => {
  mkdirSync(OUT_DIR, { recursive: true });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openGame(page, 'medium', 1, 300);
  const warning = page.getByTestId('bird-warning');
  // No bird comes while another one is there: then that one has to go first.
  await expect(async () => {
    await click(page, 'debug-hungry-bird');
    await expect(warning).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 90_000 });
  // From the overview: it circles over the clearing.
  const shot = (name: string) => page.screenshot({ path: `${OUT_DIR}/${name}.png` });
  for (let k = 0; k < 8; k++) {
    await page.waitForTimeout(700);
    await shot(`over-${k}`);
  }
  await expect(warning).toContainText('vadászik', { timeout: 45_000 });
  await page.waitForTimeout(LANDED_MS);
  // The camera goes after it now and then, while it is there.
  for (let k = 0; k < 24; k++) {
    if (k % 6 === 0 && (await warning.isVisible())) await click(page, 'bird-show');
    await shot(`hunt-${String(k).padStart(2, '0')}`);
  }
  await expect(warning).not.toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(4_000);
  await shot('after');
  expect(errors).toEqual([]);
});
