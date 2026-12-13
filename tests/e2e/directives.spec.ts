import { expect, test } from '@playwright/test';

/**
 * The colony's directives (M1-08, ADR-0026): the panel moves the work split, and a tool
 * places a mark where the garden is clicked; the list can take it away again.
 */
test('the panel splits the work and marks the garden', async ({ page }) => {
  // The scene draws slowly with software WebGL in CI: every step there takes seconds, and the
  // weather (M1-09) adds to it; three times the default (90 s) was not always enough.
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/?backend=webgl2&seed=5');
  await expect(page.getByTestId('view-switch')).toHaveAttribute('data-view', 'garden', {
    timeout: 20_000,
  });
  await page.getByTestId('colony-panel-open').click();
  const panel = page.getByTestId('colony-panel');
  await expect(panel).toBeVisible();

  // The sliders move together: more gathering, less tending.
  const forage = page.getByTestId('work-share-forage');
  const tend = page.getByTestId('work-share-tend');
  await expect(forage).toHaveValue('50');
  await forage.focus();
  for (let k = 0; k < 4; k++) await page.keyboard.press('ArrowRight');
  await expect(forage).toHaveValue('70');
  await expect(tend).toHaveValue('30');

  // A gather mark where the garden is clicked, in the middle of the view.
  await page.getByTestId('mark-tool-gather').click();
  await expect(page.getByTestId('mark-tool-gather')).toHaveAttribute('aria-pressed', 'true');
  const canvas = page.getByTestId('game-canvas');
  const box = await canvas.boundingBox();
  if (!box) throw new Error('the canvas is laid out');
  // Left of the centre, on the lawn.
  await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.55);
  await expect(canvas).toHaveCSS('cursor', 'crosshair');
  await page.mouse.down();
  await page.mouse.up();
  const marks = page.getByTestId('colony-panel-marks');
  await expect(marks).toContainText('Gyűjtőhely');
  await expect(page.getByTestId('mark-tool-gather')).toHaveAttribute('aria-pressed', 'false');

  // Esc puts an armed tool away.
  await page.getByTestId('mark-tool-avoid').click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('mark-tool-avoid')).toHaveAttribute('aria-pressed', 'false');

  await marks.getByRole('button', { name: 'Törlés' }).click();
  await expect(panel).toContainText('Még nincs jelölés.');
  expect(errors).toEqual([]);
});
