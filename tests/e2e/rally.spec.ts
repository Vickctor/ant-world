import { expect, test } from '@playwright/test';
import { openColony } from './support/newColony';

/**
 * The player's rally (MS-05, ADR-0063): the tool, a click on the lawn, the number of ants, then
 * off they go, and back when called.
 */
test('calls free ants to a place in the garden, and back', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openColony(page, '/?backend=webgl2&seed=5&debug');
  await page.getByTestId('debug-panel').evaluate((panel) => {
    (panel as HTMLElement).style.display = 'none';
  });
  await page.getByTestId('rally-open').click();
  const canvas = page.getByTestId('game-canvas');
  const box = await canvas.boundingBox();
  if (!box) throw new Error('the canvas is laid out');
  await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.55);
  await expect(canvas).toHaveCSS('cursor', 'crosshair');
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.getByTestId('rally-plan')).toBeVisible();

  // Only the free ones can go (2 at the start).
  await expect(page.getByTestId('rally-count')).toHaveText('2 hangya');
  await expect(page.getByTestId('rally-more')).toBeDisabled();
  await page.getByTestId('rally-fewer').click();
  await expect(page.getByTestId('rally-count')).toHaveText('1 hangya');
  await page.getByTestId('rally-send').click();
  await expect(page.getByTestId('rally-running')).toHaveAttribute('data-ants', '1');
  await page.getByTestId('rally-recall').click();
  await expect(page.getByTestId('rally-ended')).toHaveAttribute('data-reason', 'recalled');

  // Esc puts the tool away.
  await page.getByTestId('rally-open').click();
  await expect(page.getByTestId('rally-cancel')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('rally-cancel')).toBeHidden();
  expect(errors).toEqual([]);
});
