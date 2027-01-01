import { mkdirSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

/**
 * The winged ants in the nest and their nuptial flight (M6), to perf-results/flight/, for
 * looking at by eye.
 *
 * Run: `pnpm test:perf flight` (needs Google Chrome installed).
 */
const OUT_DIR = 'perf-results/flight';

// They fly by day only: a time zone where it is about noon now.
const ahead = 12 - new Date().getUTCHours();
const zone = `Etc/GMT${ahead > 0 ? '-' : '+'}${Math.abs(ahead)}`;
test.use({ viewport: { width: 1440, height: 900 }, timezoneId: zone });

const click = (page: Page, id: string) =>
  page.getByTestId(id).evaluate((button: HTMLElement) => button.click());

test('pictures of the winged ants and their flight', async ({ page }) => {
  mkdirSync(OUT_DIR, { recursive: true });
  page.setDefaultTimeout(30_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() =>
    localStorage.setItem(
      'hangyavilag.settings',
      JSON.stringify({ quality: 'medium', qualityFrom: 'player', sparing: false }),
    ),
  );
  await page.goto('/?debug&seed=42&phase=established&nest=ready&ants=150&date=2027-07-10');
  await expect(page.getByTestId('debug-weather')).toBeVisible({ timeout: 60_000 });
  const shot = (name: string) => page.screenshot({ path: `${OUT_DIR}/${name}.png` });
  const zoomIn = async (ticks: number) => {
    await page.mouse.move(720, 330);
    for (let k = 0; k < ticks; k++) await page.mouse.wheel(0, -300);
    await page.waitForTimeout(1_000);
  };
  for (const id of ['weather-clear', 'time-noon', 'see-garden']) await click(page, `debug-${id}`);

  await click(page, 'debug-alates');
  await click(page, 'view-to-slice');
  await page.waitForTimeout(1_500);
  await shot('nest-pupae');
  await click(page, 'debug-alates');
  await page.waitForTimeout(1_500);
  await shot('nest-winged');
  await page.getByTestId('queen-panel-toggle').click();
  await page.getByTestId('flight').scrollIntoViewIfNeeded();
  await shot('queen-page');
  await click(page, 'flight-page-start');
  await page.keyboard.press('Escape');

  await click(page, 'view-to-garden');
  await page
    .getByTestId('debug-panel')
    .evaluate((panel: HTMLElement) => panel.style.setProperty('visibility', 'hidden'));
  await zoomIn(4);
  await page.waitForTimeout(25_000);
  await shot('gathering');
  await click(page, 'debug-speed-20');
  await page.waitForTimeout(8_000);
  await click(page, 'debug-speed-1');
  await shot('mound');
  // The first take-offs, whenever the next ones leave.
  await click(page, 'debug-speed-20');
  await page.waitForTimeout(4_000);
  await click(page, 'debug-speed-1');
  const card = page.getByTestId('flight-card');
  const before = await card.textContent();
  await expect(async () => expect(await card.textContent()).not.toBe(before)).toPass({
    timeout: 120_000,
  });
  for (let k = 0; k < 8; k++) {
    await page.waitForTimeout(900);
    await shot(`leaving-${k}`);
  }
  await click(page, 'debug-speed-20');
  await expect(page.getByTestId('flight-over')).toBeVisible({ timeout: 90_000 });
  await click(page, 'debug-speed-1');
  await shot('over');
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.waitForTimeout(500);
  await shot('over-low');
  await click(page, 'flight-over-close');
  await page.keyboard.press('j');
  await click(page, 'field-journal-tab-year');
  await shot('journal');
  expect(errors).toEqual([]);
});
