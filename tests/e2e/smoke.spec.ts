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
  expect(errors).toEqual([]);
});
