import { expect, test } from '@playwright/test';
import { openActions, openEvent } from './support/actions';
import { openColony } from './support/newColony';

/**
 * The player's pheromone trails (MS-06, ADR-0070): drawn with a drag across the garden, laid by
 * the free ants, and cleared from its card.
 */
test('draws a pheromone trail, which the ants lay, and clears it', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openColony(page, '/?backend=webgl2&seed=5&ants=60&debug');
  await page.getByTestId('debug-weather-clear').evaluate((b) => (b as HTMLElement).click());
  await page.getByTestId('debug-panel').evaluate((panel) => {
    (panel as HTMLElement).style.display = 'none';
  });
  const canvas = page.getByTestId('game-canvas');
  const box = await canvas.boundingBox();
  if (!box) throw new Error('the canvas is laid out');
  const at = (x: number, y: number) => [box.x + box.width * x, box.y + box.height * y] as const;

  // Esc puts the tool away, U takes it up.
  await openActions(page);
  await page.getByTestId('trail-open').click();
  await expect(page.getByTestId('trail-armed')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('trail-armed')).toBeHidden();
  await page.keyboard.press('u');
  await expect(page.getByTestId('trail-armed')).toBeVisible();

  await page.mouse.move(...at(0.45, 0.55));
  await expect(canvas).toHaveCSS('cursor', 'crosshair');
  await page.mouse.down();
  await page.mouse.move(...at(0.38, 0.5), { steps: 8 });
  await page.mouse.move(...at(0.34, 0.45), { steps: 8 });
  await page.mouse.up();
  await expect(page.getByTestId('trail-rejected')).toBeHidden();
  const card = page.getByTestId('trail-1');
  await expect(card).toBeVisible();
  await expect(page.getByTestId('trail-armed')).toBeHidden();

  // The ants walk it to its end within a minute or two of the game.
  await expect(card).toHaveAttribute('data-state', /faint|medium|strong/, { timeout: 180_000 });
  await expect(page.getByTestId('trail-news')).toHaveAttribute('data-kind', 'laid');

  await openEvent(page, 'trail-1');
  // A roof over it (M8-02): asked for once.
  await page.getByTestId('trail-cover-1').click();
  await expect(page.getByTestId('trail-roof')).toBeVisible();
  await expect(page.getByTestId('trail-cover-1')).toBeHidden();
  await page.getByTestId('trail-clear-1').click();
  await expect(card).toBeHidden();
  expect(errors).toEqual([]);
});
