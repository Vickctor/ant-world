import { expect, test } from '@playwright/test';
import { openColony } from './support/newColony';

/**
 * M5-02h (ADR-0102): the buildings sheet has the chamber tools, the built upgrades and the
 * M8 works.
 */
test('the buildings are on one sheet', async ({ page }) => {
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
  // M8-03: the rampart at a click; the depot tool closes the sheet and waits for a place.
  await sheet.getByTestId('rampart-build').click();
  await expect(sheet.getByTestId('building-rampart')).toHaveAttribute(
    'data-state',
    /waiting|building/,
  );
  await page.screenshot({ path: 'test-results/buildings-sheet.png' });
  await sheet.getByTestId('depot-place').click();
  await expect(sheet).toHaveCount(0);
  await page.getByTestId('depot-cancel').click();
  await expect(page.getByTestId('depot-armed')).toHaveCount(0);
  // M8-04: the second way out's tool shows the slice, and waits for a place there.
  await page.getByTestId('buildings-sheet-open').click();
  await sheet.getByTestId('second-entrance-place').click();
  await expect(sheet).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByTestId('buildings-sheet-open').click();
  await expect(sheet.getByTestId('second-entrance-place')).toBeVisible();
  expect(errors).toEqual([]);
});
