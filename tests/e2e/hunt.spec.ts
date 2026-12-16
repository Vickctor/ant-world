import { expect, test } from '@playwright/test';
import { drawSmall, liveThrough, setSpeed } from './support/liveThrough';
import { openColony } from './support/newColony';
import { openPreyCard } from './support/openPreyCard';
import { startAt } from './support/startAt';

/**
 * Hunting (MS-09, ADR-0066): an insect's card plans a squad, the estimate follows the number of
 * ants, the squad sets out, and how the hunt ended is told.
 */
test('hunts an insect from its card', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await startAt(page, '2026-07-01T10:00:00Z');
  await openColony(page, '/?backend=webgl2&seed=5&ants=120&debug');
  // Clear weather: in rain the squad would stay in the nest. Slow ones: they are easy to click.
  await page.getByTestId('debug-weather-clear').evaluate((b) => (b as HTMLElement).click());
  for (let k = 0; k < 10; k++) {
    await page.getByTestId('debug-prey-nymph').evaluate((b) => (b as HTMLElement).click());
  }
  await page.getByTestId('debug-panel').evaluate((panel) => {
    (panel as HTMLElement).style.display = 'none';
  });
  await liveThrough(page, 4_500);

  expect(await openPreyCard(page)).toBe(true);
  await page.getByTestId('prey-hunt').click();
  await expect(page.getByTestId('prey-card')).toBeHidden();
  const plan = page.getByTestId('squad-plan');
  await expect(plan).toHaveAttribute('data-target', /^(beetle|nymph|larva|caterpillar)$/);
  const odds = page.getByTestId('squad-odds');
  await page.getByTestId('squad-slider').fill('1');
  await expect(odds).toHaveAttribute('data-odds', 'few');
  await page.getByTestId('squad-slider').fill('24');
  await expect(odds).toHaveAttribute('data-odds', /^(good|sure)$/);
  await page.getByTestId('squad-form').click();

  // In a pause too the order is taken; then they gather, and set on it.
  const card = page.getByTestId('squad-1');
  await expect(card).toHaveAttribute('data-ants', '24');
  await drawSmall(page);
  await setSpeed(page, '20');
  await expect(page.getByTestId('squad-hunt')).toBeVisible({ timeout: 180_000 });
  await expect(page.getByTestId('squad-hunt')).toHaveAttribute('data-outcome', /./);
  expect(errors).toEqual([]);
});
