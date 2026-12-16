import { expect, test } from '@playwright/test';
import { openColony } from './support/newColony';

/**
 * The short missions (MS-22a, ADR-0068): the journal's page shows one of each kind, and one of
 * them can be swapped for another, once a garden hour.
 */
test('shows three missions in the journal, and swaps one', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openColony(page, '/?backend=webgl2&seed=5&ants=100&debug&scene=off');
  await page.getByTestId('journal-open').click();
  await page.getByTestId('field-journal-tab-missions').click();
  await expect(page.getByTestId('journal-missions')).toBeVisible();
  for (const kind of ['hunt', 'squad', 'defence']) {
    await expect(page.getByTestId(`mission-${kind}`)).not.toHaveAttribute('data-mission', '');
  }
  const hunt = page.getByTestId('mission-hunt');
  const before = (await hunt.getAttribute('data-mission')) ?? '';
  await page.getByTestId('mission-hunt-swap').click();
  await expect(hunt).not.toHaveAttribute('data-mission', before);
  await expect(page.getByTestId('mission-squad-swap')).toBeDisabled();
  expect(errors).toEqual([]);
});
