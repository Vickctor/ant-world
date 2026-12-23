import { expect, type Page, test } from '@playwright/test';
import { switchView } from './support/actions';
import { openColony } from './support/newColony';

/** Marks a chamber with the tool `testId` at the first place of `spots` the architect allows. */
async function markAt(page: Page, testId: string, spots: readonly (readonly [number, number])[]) {
  for (const [x, y] of spots) {
    const tool = page.getByTestId(testId);
    if ((await tool.getAttribute('aria-pressed')) !== 'true') await tool.click();
    await page.mouse.click(x, y);
    await page.waitForTimeout(400);
    await page.mouse.click(x, y);
    const card = page.getByTestId('dig-mark-card');
    if (await card.isVisible()) return [x, y] as const;
  }
  throw new Error('no place for the chamber');
}

/** A marked chamber opens its card in the slice, and its red × takes the mark away. */
test('a marked chamber can be opened and taken away', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openColony(page, '/?backend=webgl2&seed=5&nest=ready&debug');
  await page.getByTestId('debug-panel').evaluate((panel) => {
    (panel as HTMLElement).style.display = 'none';
  });
  // A new squad starts from the commands only.
  await expect(page.getByTestId('squad-open')).toBeVisible();
  await expect(page.getByRole('button', { name: /Új osztag/ })).toHaveCount(1);

  await switchView(page, 'slice', 60_000);
  const spots = [420, 540, 900, 1020].flatMap((x) =>
    [560, 480, 400, 320].map((y) => [x, y] as const),
  );
  await markAt(page, 'cmd-dig-brood', spots);
  const card = page.getByTestId('dig-mark-card');
  await expect(card).toContainText('Fiókakamra');
  await expect(card).toHaveAttribute('data-order', '1');
  await markAt(page, 'cmd-dig-store', [...spots].reverse());
  await expect(card).toContainText('Készletkamra');
  await expect(card).toHaveAttribute('data-order', '2');
  await page.screenshot({ path: 'test-results/dig-mark.png' });
  await page.getByTestId('dig-mark-remove').click();
  await expect(card).toHaveCount(0);
  await page.getByTestId('buildings-sheet-open').click();
  await expect(page.getByTestId('dig-marks').getByRole('listitem')).toHaveCount(1);
  expect(errors).toEqual([]);
});
