import { expect, test } from '@playwright/test';
import { openActions, openEvent } from './support/actions';
import { openColony } from './support/newColony';

/**
 * The spider and the alarm (MS-11, ADR-0067): it is told of, the camera finds it and its card
 * offers to fight it off; the alarm calls everyone home, by its button and by its key.
 */
test('warns of a spider, shows it, and calls everyone home', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openColony(page, '/?backend=webgl2&seed=5&ants=60&debug');
  await page.getByTestId('debug-weather-clear').evaluate((b) => (b as HTMLElement).click());
  await page.getByTestId('debug-prey-spider').evaluate((b) => (b as HTMLElement).click());
  await page.getByTestId('debug-panel').evaluate((panel) => {
    (panel as HTMLElement).style.display = 'none';
  });
  await expect(page.getByTestId('spider-warning')).toBeVisible({ timeout: 30_000 });
  // Where no ant is, the fog hides it (M5-02b): let the colony see the whole garden.
  await page.getByTestId('debug-see-garden').evaluate((b) => (b as HTMLElement).click());
  await openEvent(page, 'spider-warning');
  await page.getByTestId('spider-show').click();
  const card = page.getByTestId('prey-card');
  await expect(card).toHaveAttribute('data-kind', 'spider');
  await page.getByTestId('prey-hunt').click();
  await expect(page.getByTestId('squad-plan')).toHaveAttribute('data-target', 'spider');
  await page.keyboard.press('Escape');

  await openActions(page);
  const toggle = page.getByTestId('alarm-toggle');
  await toggle.click();
  await expect(page.getByTestId('alarm-on')).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('h');
  await expect(page.getByTestId('alarm-on')).toBeHidden();
  expect(errors).toEqual([]);
});
