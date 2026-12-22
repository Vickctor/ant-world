import { expect, type Locator, test } from '@playwright/test';
import { openColony } from './support/newColony';

/**
 * The minimap and the keys (M7-02d, ADR-0104): a click on the map sends the camera there, WASD
 * slides it, and the map folds away and stays so.
 */

test.slow();

/** Where the camera looks (mm), as the map says it (refreshed at 4 Hz). */
async function camera(map: Locator): Promise<[number, number]> {
  const [x = 0, z = 0] = ((await map.getAttribute('data-camera')) ?? '').split(',').map(Number);
  return [x, z];
}

test('a click on the minimap sends the camera far out, and WASD slides it back', async ({
  page,
}) => {
  await openColony(page, '/?backend=webgl2&seed=5&debug&phase=established&nest=ready');
  const map = page.getByTestId('minimap');
  await expect(map).toBeVisible({ timeout: 30_000 });
  await expect(map).toHaveAttribute('data-camera', /\d/);

  // Three quarters of the way to the map's right edge: 5 m east of the middle.
  const box = await page.getByTestId('minimap-map').boundingBox();
  if (!box) throw new Error('no map');
  await page.mouse.click(box.x + box.width * 0.75, box.y + box.height / 2);
  await expect.poll(async () => (await camera(map))[0], { timeout: 15_000 }).toBeGreaterThan(4_950);

  const [before] = await camera(map);
  await page
    .locator('body')
    .click({ position: { x: 5, y: 5 } })
    .catch(() => {});
  await page.keyboard.down('KeyA');
  await page.waitForTimeout(1_200);
  await page.keyboard.up('KeyA');
  await expect.poll(async () => (await camera(map))[0]).toBeLessThan(before - 100);

  await map.getByRole('button').click();
  await expect(page.getByTestId('minimap-map')).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('minimap')).toHaveAttribute('data-open', 'false', {
    timeout: 30_000,
  });
});
