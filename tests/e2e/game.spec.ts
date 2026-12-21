import { expect, type Page, test } from '@playwright/test';
import { openColony } from './support/newColony';

/**
 * How long the view button may stay locked while the camera moves between the views. The move
 * takes about a second; CI draws with software WebGL at a few frames per second, and the
 * button frees on the first presenter refresh after the move, so leave plenty of room.
 */
const SWITCH_MS = 20_000;

// Both tests wait on the camera, so they get three times the usual time.
test.slow();

/** A few frames' duration, for the log: in CI it tells how slowly software WebGL draws. */
async function frameTimes(page: Page): Promise<string> {
  const times = await page.evaluate(
    () =>
      new Promise<number[]>((resolve) => {
        const out: number[] = [];
        let last = -1;
        const tick = (now: number): void => {
          if (last >= 0) out.push(now - last);
          last = now;
          if (out.length < 6) requestAnimationFrame(tick);
          else resolve(out);
        };
        requestAnimationFrame(tick);
      }),
  );
  times.sort((a, b) => a - b);
  const median = times[times.length >> 1] ?? 0;
  const max = times[times.length - 1] ?? 0;
  return `median ${Math.round(median)} ms, max ${Math.round(max)} ms over ${times.length} frames`;
}

/**
 * The game's 3D view (M1-01, ADR-0019): the garden draws behind the HUD, and the view button
 * moves the camera down into the nest slice and back up.
 */
test('the garden draws, and the view button goes down into the nest and back', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });

  await openColony(page, '/?backend=webgl2');
  await expect(page.getByTestId('game-canvas')).toBeVisible();
  const button = page.getByTestId('view-switch');
  // The button appears once the scene is up.
  await expect(button).toHaveAttribute('data-view', 'garden', { timeout: 20_000 });
  await expect(button).toHaveText('Le a fészekbe');
  // For the CI log (the list reporter prints it) and the HTML report.
  const frames = `frame time with the garden in view: ${await frameTimes(page)}`;
  process.stdout.write(`${frames}\n`);
  test.info().annotations.push({ type: 'frames', description: frames });

  await button.click();
  await expect(button).toHaveAttribute('data-view', 'slice');
  await expect(button).toBeEnabled({ timeout: SWITCH_MS }); // the camera has arrived
  await expect(button).toHaveText('Fel az erdőbe');

  await button.click();
  await expect(button).toHaveAttribute('data-view', 'garden');
  await expect(button).toBeEnabled({ timeout: SWITCH_MS });
  expect(errors).toEqual([]);
});

/**
 * Picking an ant (M1-03, ADR-0021): a click on an ant opens its card, the camera follows it,
 * the name can be changed, and Esc lets go of it.
 */
test('a click on an ant opens its card; it can be renamed, starred, and Esc closes it', async ({
  page,
}) => {
  await openColony(page, '/?backend=webgl2&seed=5');
  const button = page.getByTestId('view-switch');
  await expect(button).toHaveAttribute('data-view', 'garden', { timeout: 20_000 });
  await button.click();
  await expect(button).toBeEnabled({ timeout: SWITCH_MS });

  // Find an ant the way a player does, by the hand the pointer turns into over it, and click
  // it in the same frame: in a slow headless browser it would walk off in the meantime.
  const canvas = page.getByTestId('game-canvas');
  const card = page.getByTestId('ant-card');
  for (let attempt = 0; attempt < 5 && !(await card.isVisible()); attempt++) {
    const found = await canvas.evaluate((element: HTMLCanvasElement) => {
      const rect = element.getBoundingClientRect();
      for (let y = rect.top + 20; y < rect.bottom - 20; y += 4) {
        for (let x = rect.left + 20; x < rect.right - 20; x += 4) {
          const at = { clientX: x, clientY: y, bubbles: true, pointerId: 1, isPrimary: true };
          element.dispatchEvent(new PointerEvent('pointermove', { ...at, buttons: 0 }));
          if (element.style.cursor === 'pointer') {
            element.dispatchEvent(
              new PointerEvent('pointerdown', { ...at, button: 0, buttons: 1 }),
            );
            element.dispatchEvent(new PointerEvent('pointerup', { ...at, button: 0, buttons: 0 }));
            return true;
          }
        }
      }
      return false;
    });
    expect(found).toBe(true);
    await page.waitForTimeout(200);
  }

  await expect(card).toBeVisible();
  await expect(page.getByTestId('ant-card-entry')).toContainText('napos');
  await expect(card).toContainText('Követed');

  await page.getByTestId('ant-card-name').click();
  await page.getByTestId('ant-card-name-field').fill('Próbanév');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('ant-card-name')).toHaveText(/Próbanév/);

  // The star (M2-07d): the ant joins the favourites on the colony's card, and a click there
  // finds it again.
  const star = page.getByTestId('ant-card-star');
  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  const favourite = page.getByTestId('favourite');
  await expect(favourite).toHaveText('Próbanév');

  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();
  await favourite.click();
  await expect(card).toBeVisible();
  await expect(page.getByTestId('ant-card-name')).toHaveText(/Próbanév/);
  await expect(card).toContainText('Követed');
});
