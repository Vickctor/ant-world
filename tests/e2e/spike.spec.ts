import { expect, type Page, test } from '@playwright/test';

/**
 * The measurement scene (/?spike=garden) boots, draws grass and simulated ants, switches to
 * the nest slice (meshed in the worker), digs into it with a click, and switches back. The CI
 * has no GPU, so this checks only that it runs; the numbers come from `pnpm test:perf`.
 */

async function value(page: Page, testId: string): Promise<number> {
  return Number(await page.getByTestId(testId).getAttribute('data-value'));
}

test('the spike runs, switches to the nest slice and digs into it', async ({ page }) => {
  // The CI renders in software: every frame, and so every check here, is slow (about 1 s
  // per step on the runner). Locally the test takes about 7 s.
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/?spike=garden&n=50&backend=webgl2&grass=low&outside=50');
  const panel = page.getByTestId('spike-panel');
  await expect(panel).toHaveAttribute('data-status', 'running', { timeout: 30_000 });
  await expect(page.getByTestId('spike-backend')).toHaveText('webgl2');
  await expect.poll(() => value(page, 'spike-frames'), { timeout: 20_000 }).toBeGreaterThan(5);
  await expect.poll(() => value(page, 'spike-grass'), { timeout: 5_000 }).toBeGreaterThan(0);
  expect(await value(page, 'spike-triangles')).toBeGreaterThan(0);
  expect(await value(page, 'spike-draw-calls')).toBeGreaterThan(0);
  // The model runs: ants live in the garden too, and follow distance fields.
  expect(await value(page, 'spike-ants-where')).toBeGreaterThan(0);
  expect(await value(page, 'spike-fields')).toBeGreaterThan(0);
  // Every chunk of the slice was meshed in the worker.
  await expect
    .poll(() => value(page, 'spike-mesh'), { timeout: 10_000 })
    .toBeGreaterThanOrEqual(20);

  await page.getByTestId('spike-switch-view').click();
  await expect(page.getByTestId('spike-view')).toHaveText('fészekszelet');
  // 20 soil chunks: the slice needs many more draw calls than the garden.
  await expect.poll(() => value(page, 'spike-draw-calls'), { timeout: 5_000 }).toBeGreaterThan(20);
  expect(await value(page, 'spike-grass')).toBe(0);
  expect(await value(page, 'spike-soil')).toBeGreaterThan(20_000);

  // A click on the cut face digs: the touched chunks are meshed again.
  const meshed = await value(page, 'spike-mesh');
  const canvas = page.getByTestId('spike-canvas');
  const box = await canvas.boundingBox();
  if (!box) throw new Error('no canvas');
  await canvas.click({ position: { x: box.width * 0.6, y: box.height * 0.5 } });
  await expect.poll(() => value(page, 'spike-mesh'), { timeout: 15_000 }).toBeGreaterThan(meshed);

  await page.getByTestId('spike-switch-view').click();
  await expect(page.getByTestId('spike-view')).toHaveText('kert');
  expect(errors).toEqual([]);
});
