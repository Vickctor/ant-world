import { expect, test } from '@playwright/test';
import { openActions, openEvent } from './support/actions';
import { drawSmall, setSpeed } from './support/liveThrough';
import { openColony } from './support/newColony';

/**
 * The guard posts (MS-10, ADR-0071): guards assigned with the rest of the work stand at the
 * entrance, then at the post marked in the garden, and go first into a new squad.
 */
test('assigns guards, marks a post for them, and calls them into a squad', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openColony(page, '/?backend=webgl2&seed=5&ants=60&debug&nest=ready');
  await page.getByTestId('debug-weather-clear').evaluate((b) => (b as HTMLElement).click());
  await page.getByTestId('debug-panel').evaluate((panel) => {
    (panel as HTMLElement).style.display = 'none';
  });
  await page.getByTestId('colony-panel-open').click();
  const count = page.getByTestId('crew-count-guard');
  await count.fill('6');
  await count.press('Enter');
  await openEvent(page, 'post-0');
  await expect(page.getByTestId('post-0')).toHaveAttribute('data-guards', '6');
  await page.getByTestId('colony-panel-open').click();

  // Esc puts the tool away, O takes it up.
  const canvas = page.getByTestId('game-canvas');
  const box = await canvas.boundingBox();
  if (!box) throw new Error('the canvas is laid out');
  const at = [box.x + box.width * 0.42, box.y + box.height * 0.52] as const;
  await openActions(page);
  await page.getByTestId('post-open').click();
  await expect(page.getByTestId('post-armed')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('post-armed')).toBeHidden();
  await page.keyboard.press('o');
  await page.mouse.move(...at);
  await expect(canvas).toHaveCSS('cursor', 'crosshair');
  await page.mouse.click(...at);
  const card = page.getByTestId('post-1');
  await expect(card).toHaveAttribute('data-guards', '6');
  await expect(page.getByTestId('post-0')).toBeHidden();
  // Fewer than the eight the spider fears. They walk there on a small, quick picture.
  const fullSize = await drawSmall(page);
  await setSpeed(page, '5');
  await expect(card).toHaveAttribute('data-state', 'weak', { timeout: 180_000 });
  await fullSize();

  await page.keyboard.press('g');
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.6);
  await page.getByTestId('squad-form').click();
  await expect(page.getByTestId('squad-1')).toBeVisible();
  await openEvent(page, 'post-1');
  await expect(card).not.toHaveAttribute('data-guards', '6');
  await openEvent(page, 'squad-1');
  await page.getByTestId('squad-disband-1').click();
  await openEvent(page, 'post-1');
  await expect(card).toHaveAttribute('data-guards', '6');

  await page.getByTestId('post-clear-1').click();
  await expect(card).toBeHidden();
  await openEvent(page, 'post-0');
  await expect(page.getByTestId('post-0')).toBeVisible();
  expect(errors).toEqual([]);
});
