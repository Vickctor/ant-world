import { expect, test } from '@playwright/test';
import { openColony } from './support/newColony';
import { openPreyCard } from './support/openPreyCard';

/** The garden's living insects (MS-08, ADR-0065): one is clicked, and its card opens. */
test('opens the card of an insect in the garden', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openColony(page, '/?backend=webgl2&seed=5&debug');
  for (let k = 0; k < 10; k++) {
    await page.getByTestId('debug-prey-beetle').evaluate((b) => (b as HTMLElement).click());
  }
  await page.getByTestId('debug-panel').evaluate((panel) => {
    (panel as HTMLElement).style.display = 'none';
  });
  // The beetles run in from the garden's edge.
  await page.getByTestId('speed-5').click();
  await page.waitForTimeout(12_000);
  await page.getByTestId('speed-pause').click();

  expect(await openPreyCard(page)).toBe(true);
  const card = page.getByTestId('prey-card');
  await expect(card).toHaveAttribute('data-kind', /^(beetle|nymph|larva|caterpillar)$/);
  await expect(page.getByTestId('prey-card-doing')).not.toBeEmpty();
  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();
  expect(errors).toEqual([]);
});
