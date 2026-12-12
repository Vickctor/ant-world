import { expect, test } from '@playwright/test';

test('the app boots without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });

  await page.goto('/');

  await expect(page).toHaveTitle('Hangyavilág');
  await expect(page.getByTestId('app-root')).toBeAttached();
  // A new game starts with the founding phase, biology accelerated.
  await expect(page.getByTestId('hud-phase')).toHaveText('Alapítás');
  await expect(page.getByTestId('hud-day')).toHaveText('1. nap');
  await expect(page.getByText('gyorsítva')).toBeVisible();
  // Let the game loop run for a while: errors inside frames must surface too.
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
});
