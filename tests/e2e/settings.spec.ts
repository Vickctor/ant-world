import { expect, test } from '@playwright/test';
import { openColony } from './support/newColony';

test('the settings page scrolls to its last row in a low window', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 520 });
  await openColony(page, '/?backend=webgl2&seed=5&nest=ready&debug&scene=off');
  await page.getByTestId('settings-open').click();
  const panel = page.getByTestId('settings');
  const box = await panel.boundingBox();
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(520);

  // The wheel, as a player would: scrolling by script would also move a page that cannot scroll.
  const last = panel.getByRole('button').last();
  await expect(last).not.toBeInViewport();
  await page.getByTestId('settings-follow-day').hover();
  await page.mouse.wheel(0, 2000);
  await expect(last).toBeInViewport({ ratio: 1 });
  await expect(panel.getByRole('button', { name: 'Bezárás' })).toBeInViewport();
  await page.screenshot({ path: 'test-results/settings-low-window.png' });
});

test('thrifty drawing can be turned off and on, and stays so after a reload', async ({ page }) => {
  const url = '/?backend=webgl2&seed=5&nest=ready&debug&scene=off';
  await openColony(page, url);
  const toggle = page.getByTestId('settings-sparing');
  await page.getByTestId('settings-open').click();
  await expect(toggle).toBeChecked();
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await page.goto(url);
  await page.getByTestId('settings-open').click();
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await expect(toggle).toBeChecked();
});

test('fewer frames are kept on the device', async ({ page }) => {
  const url = '/?backend=webgl2&seed=5&nest=ready&debug&scene=off';
  await openColony(page, url);
  const toggle = page.getByTestId('settings-half-rate');
  await page.getByTestId('settings-open').click();
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await page.goto(url);
  await page.getByTestId('settings-open').click();
  await expect(toggle).toBeChecked();
});
