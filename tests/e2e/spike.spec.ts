import { expect, type Page, test } from '@playwright/test';

/**
 * The garden measurement scene (/?spike=garden) boots, draws grass and ants, and switches to
 * the nest slice and back. The CI has no GPU, so this checks only that it runs; the numbers
 * come from `pnpm test:perf`.
 */

async function value(page: Page, testId: string): Promise<number> {
  return Number(await page.getByTestId(testId).getAttribute('data-value'));
}

test('the garden spike runs and switches to the nest slice', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/?spike=garden&n=50&backend=webgl2&grass=low&soil=400');
  const panel = page.getByTestId('spike-panel');
  await expect(panel).toHaveAttribute('data-status', 'running', { timeout: 30_000 });
  await expect(page.getByTestId('spike-backend')).toHaveText('webgl2');
  await expect.poll(() => value(page, 'spike-frames'), { timeout: 20_000 }).toBeGreaterThan(5);
  await expect.poll(() => value(page, 'spike-grass'), { timeout: 5_000 }).toBeGreaterThan(0);
  expect(await value(page, 'spike-triangles')).toBeGreaterThan(0);
  expect(await value(page, 'spike-draw-calls')).toBeGreaterThan(0);

  await page.getByTestId('spike-switch-view').click();
  await expect(page.getByTestId('spike-view')).toHaveText('fészekszelet');
  // 40 soil chunks: the slice needs many more draw calls than the garden.
  await expect.poll(() => value(page, 'spike-draw-calls'), { timeout: 5_000 }).toBeGreaterThan(40);
  expect(await value(page, 'spike-grass')).toBe(0);

  await page.getByTestId('spike-switch-view').click();
  await expect(page.getByTestId('spike-view')).toHaveText('kert');
  expect(errors).toEqual([]);
});
