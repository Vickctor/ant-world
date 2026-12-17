import { expect, test } from '@playwright/test';
import { openActions } from './support/actions';
import { openColony } from './support/newColony';

/**
 * The nest entrance (MS-07, ADR-0073): rain runs in at the open hole, L calls everyone in and
 * fills it, and the button opens it again. M has the young carried down and back (MS-07b, ADR-0075).
 */
test('warns of rain running in, seals the entrance, and opens it again', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openColony(page, '/?backend=webgl2&seed=5&ants=60&debug');
  await page.getByTestId('debug-weather-rain').evaluate((b) => (b as HTMLElement).click());
  await page.getByTestId('debug-panel').evaluate((panel) => {
    (panel as HTMLElement).style.display = 'none';
  });
  await expect(page.getByTestId('entrance-flooding')).toBeVisible({ timeout: 60_000 });

  const rescue = page.getByTestId('rescue-state');
  await page.keyboard.press('m');
  await expect(rescue).toBeVisible();
  await openActions(page);
  await expect(page.getByTestId('rescue-toggle')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('rescue-toggle').click();
  await expect(rescue).toBeHidden();

  await page.keyboard.press('l');
  const state = page.getByTestId('entrance-state');
  await expect(state).toHaveAttribute('data-phase', 'closing');
  await page.getByTestId('speed-20').click();
  await expect(state).toHaveAttribute('data-phase', 'sealed', { timeout: 120_000 });
  await expect(page.getByTestId('entrance-flooding')).toBeHidden();
  await expect(page.getByTestId('entrance-news')).toHaveAttribute('data-kind', 'sealed');

  await openActions(page);
  await page.getByTestId('entrance-toggle').click();
  await expect(state).toHaveAttribute('data-phase', 'opening');
  await expect(state).toBeHidden({ timeout: 120_000 });
  expect(errors).toEqual([]);
});
