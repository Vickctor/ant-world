import { expect, test } from '@playwright/test';

const GAME = '/?debug&seed=42&phase=established&nest=ready&difficulty=normal';

/** The film look (ADR-0173) starts, with its own files, in the garden and in the nest. */
test('the film look draws the garden and the nest', async ({ page }) => {
  const errors: string[] = [];
  const files = new Map<string, number>();
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    const { pathname } = new URL(response.url());
    if (pathname.includes('/film/')) files.set(pathname, response.status());
  });

  await page.goto(`${GAME}&look=film`);
  await expect(page.getByTestId('view-switch')).toBeVisible();
  await page.getByTestId('view-to-slice').click();
  await expect.poll(() => [...files.keys()]).toContain('/film/ant.bin');
  await expect.poll(() => [...files.keys()]).toContain('/film/wall.webp');
  expect([...files.values()].every((status) => status === 200)).toBe(true);
  expect(errors).toEqual([]);
});

test('the usual look loads none of the film files', async ({ page }) => {
  const files: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/film/')) files.push(request.url());
  });
  await page.goto(GAME);
  await expect(page.getByTestId('view-switch')).toBeVisible();
  await page.getByTestId('view-to-slice').click();
  await expect(page.getByTestId('debug-triangles')).not.toHaveAttribute('data-value', '0');
  expect(files).toEqual([]);
});
