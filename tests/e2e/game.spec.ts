import { expect, test } from '@playwright/test';

/**
 * The game's 3D view (M1-01, ADR-0019): the garden draws behind the HUD, and the view button
 * moves the camera down into the nest slice and back up.
 */
test('the garden draws, and the view button goes down into the nest and back', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });

  await page.goto('/?backend=webgl2');
  await expect(page.getByTestId('game-canvas')).toBeVisible();
  const button = page.getByTestId('view-switch');
  // The button appears once the scene is up.
  await expect(button).toHaveAttribute('data-view', 'garden', { timeout: 20_000 });
  await expect(button).toHaveText('Le a fészekbe');

  await button.click();
  await expect(button).toHaveAttribute('data-view', 'slice');
  await expect(button).toBeEnabled({ timeout: 5_000 }); // the camera has arrived
  await expect(button).toHaveText('Fel a kertbe');

  await button.click();
  await expect(button).toHaveAttribute('data-view', 'garden');
  await expect(button).toBeEnabled({ timeout: 5_000 });
  expect(errors).toEqual([]);
});
