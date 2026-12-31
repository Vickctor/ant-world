import { mkdirSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

/**
 * The antlion's pit and the ladybird on the aphids (MV-04), to perf-results/beasts/, for looking
 * at by eye.
 *
 * Run: `pnpm test:perf beasts` (needs Google Chrome installed).
 */
const OUT_DIR = 'perf-results/beasts';

const click = (page: Page, id: string) =>
  page.getByTestId(id).evaluate((button: HTMLElement) => button.click());

test('pictures of the pit and the ladybird', async ({ page }) => {
  mkdirSync(OUT_DIR, { recursive: true });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() =>
    localStorage.setItem(
      'hangyavilag.settings',
      JSON.stringify({ quality: 'medium', qualityFrom: 'player', sparing: false }),
    ),
  );
  await page.goto('/?debug&seed=42&phase=established&nest=ready&difficulty=normal&ants=150');
  await expect(page.getByTestId('debug-weather')).toBeVisible({ timeout: 60_000 });
  const shot = (name: string) => page.screenshot({ path: `${OUT_DIR}/${name}.png` });
  for (const id of ['season-summer', 'weather-clear', 'time-noon', 'see-garden']) {
    await click(page, `debug-${id}`);
  }
  await click(page, 'debug-antlion');
  await page.waitForTimeout(1_000);
  await shot('overview');
  // It comes once the ants know of the aphids.
  await click(page, 'debug-speed-20');
  const ladybird = page.getByTestId('debug-show-ladybird');
  await expect(async () => {
    await click(page, 'debug-ladybird');
    await expect(ladybird).toBeAttached({ timeout: 1_000 });
  }).toPass({ timeout: 120_000 });
  await click(page, 'debug-speed-1');
  await click(page, 'debug-show-ladybird');
  await page.waitForTimeout(700);
  await shot('arrives');
  await page.waitForTimeout(3_500);
  await shot('ladybird');
  await page.waitForTimeout(12_000);
  await shot('ladybird-2');
  await click(page, 'debug-show-antlion');
  await page.waitForTimeout(2_500);
  await shot('pit');
  // The first ant that slips in, whenever one comes by.
  const tries = page.getByTestId('debug-beast-tries');
  const before = await tries.getAttribute('data-value');
  await click(page, 'debug-speed-20');
  await expect(tries).not.toHaveAttribute('data-value', before ?? '0', { timeout: 120_000 });
  await click(page, 'debug-speed-1');
  for (let k = 0; k < 8; k++) {
    await shot(`strike-${k}`);
    await page.waitForTimeout(400);
  }
  for (const time of ['dusk', 'midnight']) {
    await click(page, `debug-time-${time}`);
    await page.waitForTimeout(2_000);
    await shot(`pit-${time}`);
  }
  expect(errors).toEqual([]);
});
