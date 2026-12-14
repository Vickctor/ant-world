import { expect, test } from '@playwright/test';
import { openColony } from './support/newColony';

test('the app boots without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });

  await openColony(page, '/');

  await expect(page).toHaveTitle('Hangyavilág');
  await expect(page.getByTestId('app-root')).toBeAttached();
  // A new game starts with an established colony at the normal tempo, its stores full.
  await expect(page.getByTestId('hud-phase')).toHaveText('Kolónia');
  await expect(page.getByTestId('hud-day')).toHaveText('1. nap');
  await expect(page.getByText('gyorsítva')).toHaveCount(0);
  await expect(page.getByRole('meter', { name: 'Cukor' })).toHaveAttribute('value', '100');
  await expect(page.getByRole('meter', { name: 'Fehérje' })).toHaveAttribute('value', '100');
  // Let the game loop run for a while: errors inside frames must surface too.
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
});
