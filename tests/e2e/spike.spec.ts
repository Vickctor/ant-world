import { expect, type Page, test } from '@playwright/test';

/**
 * The render measurement scene (/?spike=crowd) boots and draws on both hosts. The CI has no
 * GPU, so this checks only that it runs; the numbers come from `pnpm test:perf`.
 */

async function value(page: Page, testId: string): Promise<number> {
  return Number(await page.getByTestId(testId).getAttribute('data-value'));
}

for (const host of ['plain', 'r3f'] as const) {
  test(`the crowd spike runs on the ${host} host`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto(`/?spike=crowd&n=50&backend=webgl2&host=${host}&soil=400`);
    const panel = page.getByTestId('spike-panel');
    await expect(panel).toHaveAttribute('data-status', 'running', { timeout: 30_000 });
    await expect(page.getByTestId('spike-backend')).toHaveText('webgl2');
    await expect.poll(() => value(page, 'spike-frames'), { timeout: 20_000 }).toBeGreaterThan(5);
    expect(await value(page, 'spike-triangles')).toBeGreaterThan(0);
    expect(await value(page, 'spike-draw-calls')).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
}
