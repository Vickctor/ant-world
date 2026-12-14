import { expect, type Page, test } from '@playwright/test';
import { openColony } from './support/newColony';

/**
 * Saving and time (M0-11, ADR-0018). The browser's clock is Playwright's (`page.clock`), so
 * the tests can turn the machine's clock back and forth like a player could.
 */

const HOUR = 3_600_000;
const START = new Date('2027-05-01T09:00:00');

/** Raw number behind a debug value (the panel refreshes at 4 Hz). */
async function value(page: Page, testId: string): Promise<number> {
  return Number(await page.getByTestId(testId).getAttribute('data-value'));
}

async function openGame(page: Page): Promise<void> {
  await openColony(page, '/?debug&scene=off');
  await expect(page.getByTestId('debug-panel')).toBeVisible();
  await expect.poll(() => value(page, 'debug-tick')).toBeGreaterThan(20);
}

/** Pauses the loop, saves, and returns the tick and state hash that were written. */
async function pauseAndSave(page: Page): Promise<{ tick: number; hash: number }> {
  await page.getByTestId('debug-pause').click();
  await page.waitForTimeout(400); // the panel catches up with the paused state
  const tick = await value(page, 'debug-tick');
  await page.getByTestId('debug-save-now').click();
  await expect.poll(() => value(page, 'debug-save-tick')).toBe(tick);
  return { tick, hash: await value(page, 'debug-save-hash') };
}

test.describe('saving', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: START });
  });

  test('a reload continues from exactly the saved state', async ({ page }) => {
    await openGame(page);
    await expect(page.getByTestId('debug-started')).toHaveText('új játék');
    const saved = await pauseAndSave(page);

    await page.reload();
    await expect(page.getByTestId('debug-panel')).toBeVisible();
    await expect(page.getByTestId('debug-started')).toContainText('mentésből');
    expect(await value(page, 'debug-loaded-tick')).toBe(saved.tick);
    expect(await value(page, 'debug-loaded-hash')).toBe(saved.hash);
    // And it runs on from there.
    await expect.poll(() => value(page, 'debug-tick')).toBeGreaterThan(saved.tick);
  });

  test('saves by itself when the page is left', async ({ page }) => {
    await openGame(page);
    const seen = await value(page, 'debug-tick');
    await page.reload();
    await expect(page.getByTestId('debug-started')).toContainText('mentésből');
    expect(await value(page, 'debug-loaded-tick')).toBeGreaterThanOrEqual(seen);
  });

  test('turning the clock back credits nothing, and neither does setting it right', async ({
    page,
  }) => {
    await openGame(page);
    const saved = await pauseAndSave(page);

    const now = await page.evaluate(() => Date.now());
    await page.clock.setSystemTime(now - HOUR);
    await page.reload();
    await expect(page.getByTestId('debug-panel')).toBeVisible();
    expect(await value(page, 'debug-loaded-tick')).toBe(saved.tick);
    await expect.poll(() => value(page, 'debug-clock-back')).toBe(1);
    expect(await value(page, 'debug-gaps')).toBe(0);
    expect(await value(page, 'debug-clock-ahead')).toBeGreaterThan(HOUR - 60_000);

    // Setting the clock right again earns nothing: that hour was never away.
    await page.clock.setSystemTime((await page.evaluate(() => Date.now())) + HOUR);
    await page.waitForTimeout(500);
    expect(await value(page, 'debug-gaps')).toBe(0);
    await expect.poll(() => value(page, 'debug-clock-ahead')).toBeLessThan(60_000);

    // Only time beyond what the game has lived counts as an absence.
    await page.clock.setSystemTime((await page.evaluate(() => Date.now())) + 2 * HOUR);
    await expect.poll(() => value(page, 'debug-gaps')).toBe(1);
  });
});

test('only one tab simulates; the next takes over when it closes', async ({ context }) => {
  const first = await context.newPage();
  await openGame(first);

  const second = await context.newPage();
  await second.goto('/?debug&scene=off');
  await expect(second.getByTestId('start-other-tab')).toBeVisible();
  await expect(second.getByTestId('debug-panel')).toHaveCount(0);

  const saved = await pauseAndSave(first);
  await first.close();
  await expect(second.getByTestId('debug-panel')).toBeVisible();
  await expect(second.getByTestId('debug-started')).toContainText('mentésből');
  expect(await value(second, 'debug-loaded-tick')).toBe(saved.tick);
});

test('a seed in the URL starts a new game instead of the saved one', async ({ page }) => {
  await openGame(page);
  await pauseAndSave(page);
  await page.goto('/?debug&scene=off&seed=42');
  await expect(page.getByTestId('debug-started')).toHaveText('új játék');
});
