import { expect, test } from '@playwright/test';
import { openColony } from './support/newColony';

/**
 * The small feedbacks (M5-02, ADR-0085): the lights in the 3D view cannot be read from the
 * page, but the player's "fewer moving things" setting can: the mark the stylesheets read.
 */
test('the calm setting marks the page, for the stylesheets, and is kept (M5-02)', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openColony(page, '/?backend=webgl2&seed=5&nest=ready&debug&scene=off');
  const html = page.locator('html');
  await expect(html).not.toHaveAttribute('data-motion', 'calm');

  await page.getByTestId('settings-open').click();
  const calm = page.getByTestId('settings-calm-motion');
  await expect(calm).not.toBeChecked();
  await calm.click();
  await expect(calm).toBeChecked();
  await expect(html).toHaveAttribute('data-motion', 'calm');

  await page.reload();
  await expect(html).toHaveAttribute('data-motion', 'calm');
  await page.getByTestId('settings-open').click();
  await expect(page.getByTestId('settings-calm-motion')).toBeChecked();
  await page.getByTestId('settings-calm-motion').click();
  await expect(html).not.toHaveAttribute('data-motion', 'calm');
  expect(errors).toEqual([]);
});
