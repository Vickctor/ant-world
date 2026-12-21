import { expect, test } from '@playwright/test';
import { openColony } from './support/newColony';

/**
 * M5-02h (ADR-0102): the buildings sheet has the chamber tools, the built upgrades and the
 * locked M8 works; the tenders' aphid eating is a switch in the split, off at first.
 */
test('the buildings are on one sheet, and aphid eating is a switch', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openColony(page, '/?backend=webgl2&seed=5&nest=ready&debug');
  await page.getByTestId('debug-panel').evaluate((panel) => {
    (panel as HTMLElement).style.display = 'none';
  });

  // The split keeps the crew; the chambers moved to the buildings.
  await page.getByTestId('colony-panel-open').click();
  await expect(page.getByTestId('colony-panel')).toBeVisible();
  await expect(page.getByTestId('dig-section')).toHaveCount(0);
  const eat = page.getByTestId('crew-eat-aphids');
  await expect(eat).not.toBeChecked();
  await eat.click();
  await expect(eat).toBeChecked();
  await page.getByTestId('colony-panel-open').click();

  await page.getByTestId('buildings-sheet-open').click();
  const sheet = page.getByTestId('buildings-sheet');
  await expect(sheet).toBeVisible();
  await expect(sheet.getByTestId('building-coveredTrail')).toBeVisible();
  await sheet.getByTestId('building-aphidBarn').click();
  await expect(sheet.getByTestId('upgrade-details')).toBeVisible();
  const store = sheet.getByTestId('dig-tool-store');
  await store.click();
  await expect(store).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: 'test-results/buildings-sheet.png' });
  expect(errors).toEqual([]);
});
