import { expect, type Page, test } from '@playwright/test';
import { openColony } from './support/newColony';

/** The files the browser keeps for the next start (ADR-0153). */
test.use({ serviceWorkers: 'allow' });

const CACHE = 'hangyavilag-files';
const GAME = '/?debug&backend=webgl2';

const keptFiles = (page: Page): Promise<string[]> =>
  page.evaluate(async (name) => {
    const keys = await (await caches.open(name)).keys();
    return keys.map(({ url }) => new URL(url).pathname);
  }, CACHE);

/** Until all that the start asked for is kept. */
async function settled(page: Page): Promise<string[]> {
  let before = -1;
  await expect
    .poll(
      async () => {
        const { length } = await keptFiles(page);
        const still = length > 20 && length === before;
        before = length;
        return still;
      },
      { timeout: 20_000, intervals: [1_000] },
    )
    .toBe(true);
  return keptFiles(page);
}

test('the second start needs no network, and the colony is still there', async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  await openColony(page, GAME);
  const files = await settled(page);
  expect(files).toContain('/');
  expect(files).toContain('/assets/manifest.json');
  await page.getByTestId('debug-save-now').evaluate((button: HTMLElement) => button.click());
  await expect(page.getByTestId('debug-save-tick')).not.toHaveAttribute('data-value', '');

  await context.setOffline(true);
  page.on('pageerror', (error) => errors.push(error.message));
  await page.reload();
  await expect(page.getByTestId('hud-phase')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('start-loading')).toHaveCount(0, { timeout: 30_000 });
  await expect(page.getByTestId('new-game-start')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a new version is shown at the next start, and the old one’s files go', async ({ page }) => {
  await openColony(page, GAME);
  await settled(page);
  // As if an older version had been kept.
  await page.evaluate(async (name) => {
    const cache = await caches.open(name);
    await cache.put('/assets/index-OldOld12.js', new Response('old'));
    await cache.put(
      '/',
      new Response('<p>old page</p>', { headers: { 'content-type': 'text/html' } }),
    );
  }, CACHE);
  await page.reload();
  await expect(page.getByTestId('hud-phase')).toBeVisible({ timeout: 30_000 });
  await expect
    .poll(() => keptFiles(page), { timeout: 20_000 })
    .not.toContain('/assets/index-OldOld12.js');
  expect((await keptFiles(page)).length).toBeGreaterThan(20);
});
