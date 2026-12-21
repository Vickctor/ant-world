import { expect, type Page, test } from '@playwright/test';
import { openColony } from './support/newColony';

/**
 * The news that the garden became a forest (M7-02c3, ADR-0103): once, and only to a player
 * whose colony is older than the change.
 */

const SETTINGS_KEY = 'hangyavilag.settings';

/** As if the colony had been founded before the forest came. */
async function forgetTheNews(page: Page): Promise<void> {
  await page.evaluate((key) => {
    const { forestNewsRead: _, ...rest } = JSON.parse(localStorage.getItem(key) ?? '{}');
    localStorage.setItem(key, JSON.stringify(rest));
  }, SETTINGS_KEY);
}

test('an older colony hears about the forest once', async ({ page }) => {
  await openColony(page, '/?debug&scene=off');
  await expect(page.getByTestId('forest-notice')).toHaveCount(0);
  await page.getByTestId('debug-save-now').click();
  await expect(page.getByTestId('debug-save-tick')).toHaveAttribute('data-value', /[1-9]/);

  await forgetTheNews(page);
  await page.reload();
  const notice = page.getByTestId('forest-notice');
  await expect(notice).toContainText('erdő');
  await notice.getByRole('button').click();
  await expect(notice).toHaveCount(0);

  await page.reload();
  await expect(page.getByTestId('debug-panel')).toBeVisible();
  await expect(page.getByTestId('forest-notice')).toHaveCount(0);
});
