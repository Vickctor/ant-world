import { expect, test } from '@playwright/test';

/** The realistic sample (/?sample=realistic, ADR-0112) starts, draws, and changes its view. */
test('the realistic sample draws and changes its view', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 640, height: 360 });
  await page.goto('/?sample=realistic&quality=low&backend=webgl2&view=nest');
  const panel = page.getByTestId('sample-panel');
  await expect(panel).toHaveAttribute('data-status', 'running', { timeout: 60_000 });
  await expect(panel).toHaveAttribute('data-fps', /\d/, { timeout: 60_000 });
  await page.getByTestId('sample-view-queen').click();
  await expect(page.getByTestId('sample-view-queen')).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});
