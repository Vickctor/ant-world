import { expect, type Page, test } from '@playwright/test';
import { openColony } from './support/newColony';
import { startAt } from './support/startAt';

const value = async (page: Page, id: string) =>
  Number(await page.getByTestId(id).getAttribute('data-value'));

/** Pause and the speeds on the HUD (MS-01, ADR-0061). */
test.describe('the game speed', () => {
  test.beforeEach(async ({ page }) => {
    // A decision note slows the game, as it should: with no rain on its way none comes.
    await startAt(page, '2026-07-01T10:00:00Z');
    await openColony(page, '/?debug&seed=42&phase=established&scene=off');
  });

  test('is set by clicks and keys, and the space bar pauses', async ({ page }) => {
    const pause = page.getByTestId('speed-pause');
    await expect(page.getByTestId('speed-1')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('speed-5').click();
    await expect(page.getByTestId('speed-5')).toHaveAttribute('aria-pressed', 'true');

    // The clicked button has the focus: the space bar is still the pause.
    await page.keyboard.press('Space');
    await expect(pause).toHaveAttribute('aria-pressed', 'true');
    // The debug panel looks at the model four times a second.
    await page.waitForTimeout(400);
    const paused = await value(page, 'debug-tick');
    await page.waitForTimeout(400);
    expect(await value(page, 'debug-tick')).toBe(paused);

    // A button reached with the keyboard is pressed by it, as everywhere.
    await page.getByTestId('speed-pause').focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    await expect(page.getByTestId('speed-1')).toHaveAttribute('aria-pressed', 'true');

    await page.keyboard.press('3');
    await expect(page.getByTestId('speed-20')).toHaveAttribute('aria-pressed', 'true');
    await expect(pause).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(() => value(page, 'debug-tick')).toBeGreaterThan(paused);
    // The garden's clock runs ahead of the wall's.
    await expect(page.getByTestId('debug-world-ms')).toContainText('előrébb', { timeout: 15_000 });
  });

  test('takes commands while paused', async ({ page }) => {
    await page.getByTestId('speed-pause').click();
    await page.getByTestId('debug-add-larva').click();
    // Five join the nest's own ten (M2-09), without a step.
    await expect(page.getByTestId('hud-census')).toContainText('15 lárva');
    await expect(page.getByTestId('speed-pause')).toHaveAttribute('aria-pressed', 'true');
  });

  test('slows down by itself when a gauge turns urgent, and says why', async ({ page }) => {
    await page.getByTestId('speed-20').click();
    await page.getByTestId('debug-empty-stores').click();
    await expect(page.getByTestId('speed-slowed')).toContainText('Lelassítottunk', {
      timeout: 15_000,
    });
    await expect(page.getByTestId('speed-1')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('speed-20').click();
    await expect(page.getByTestId('speed-slowed')).toHaveCount(0);
  });
});
