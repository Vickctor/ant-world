import { expect, test } from '@playwright/test';

/**
 * CI draws the game with software WebGL at about a frame a second, and every Playwright action
 * waits for frames, so one step there takes seconds. Waits on the model get this long.
 */
const MODEL_MS = 30_000;

/**
 * The colony's directives (M1-08, ADR-0026): the panel moves the work split, and a tool
 * places a mark where the garden is clicked; the list can take it away again.
 */
test('the panel splits the work and marks the garden', async ({ page }) => {
  // About twenty steps of a few seconds each in CI (see MODEL_MS).
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/?backend=webgl2&seed=5');
  await expect(page.getByTestId('view-switch')).toHaveAttribute('data-view', 'garden', {
    timeout: MODEL_MS,
  });
  await page.getByTestId('colony-panel-open').click();
  const panel = page.getByTestId('colony-panel');
  await expect(panel).toBeVisible({ timeout: MODEL_MS });

  // The sliders move together: more gathering, less tending.
  const forage = page.getByTestId('work-share-forage');
  const tend = page.getByTestId('work-share-tend');
  await expect(forage).toHaveValue('50', { timeout: MODEL_MS });
  await forage.focus();
  for (let k = 0; k < 4; k++) await page.keyboard.press('ArrowRight');
  await expect(forage).toHaveValue('70', { timeout: MODEL_MS });
  await expect(tend).toHaveValue('30', { timeout: MODEL_MS });

  // A gather mark where the garden is clicked, in the middle of the view.
  await page.getByTestId('mark-tool-gather').click();
  await expect(page.getByTestId('mark-tool-gather')).toHaveAttribute('aria-pressed', 'true', {
    timeout: MODEL_MS,
  });
  // Left of the centre, on the lawn: the pointer turns into a crosshair there, and a click
  // places the mark. All in one go, as a player's hand would, without waiting for frames.
  const canvas = page.getByTestId('game-canvas');
  await expect
    .poll(
      () =>
        canvas.evaluate((element: HTMLCanvasElement) => {
          const rect = element.getBoundingClientRect();
          const at = {
            clientX: rect.left + rect.width * 0.35,
            clientY: rect.top + rect.height * 0.55,
            bubbles: true,
            pointerId: 1,
            isPrimary: true,
          };
          element.dispatchEvent(new PointerEvent('pointermove', { ...at, buttons: 0 }));
          if (element.style.cursor !== 'crosshair') return element.style.cursor;
          element.dispatchEvent(new PointerEvent('pointerdown', { ...at, button: 0, buttons: 1 }));
          element.dispatchEvent(new PointerEvent('pointerup', { ...at, button: 0, buttons: 0 }));
          return 'placed';
        }),
      { timeout: MODEL_MS },
    )
    .toBe('placed');
  const marks = page.getByTestId('colony-panel-marks');
  await expect(marks).toContainText('Gyűjtőhely', { timeout: MODEL_MS });
  await expect(page.getByTestId('mark-tool-gather')).toHaveAttribute('aria-pressed', 'false', {
    timeout: MODEL_MS,
  });

  // Esc puts an armed tool away.
  await page.getByTestId('mark-tool-avoid').click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('mark-tool-avoid')).toHaveAttribute('aria-pressed', 'false', {
    timeout: MODEL_MS,
  });

  await marks.getByRole('button', { name: 'Törlés' }).click();
  await expect(panel).toContainText('Még nincs jelölés.', { timeout: MODEL_MS });
  expect(errors).toEqual([]);
});
