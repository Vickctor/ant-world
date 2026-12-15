import { expect, test } from '@playwright/test';
import { openColony } from './support/newColony';

/**
 * The colony's directives (M1-08, ADR-0026): the panel moves the work split, and a tool
 * places a mark where the garden is clicked; the list can take it away again.
 */
test('the panel splits the work and marks the garden', async ({ page }) => {
  // The scene draws slowly with software WebGL in CI: every step there takes seconds, and the
  // weather (M1-09) adds to it; three times the default (90 s) was not always enough.
  test.setTimeout(300_000);
  const t0 = Date.now();
  const lap = (what: string): void => {
    process.stdout.write(`LAP ${what} ${Date.now() - t0}\n`);
  };
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await openColony(page, '/?backend=webgl2&seed=5');
  lap('colony open');
  await expect(page.getByTestId('view-switch')).toHaveAttribute('data-view', 'garden', {
    timeout: 20_000,
  });
  lap("await page.getByTestId('colony");
  await page.getByTestId('colony-panel-open').click();
  const panel = page.getByTestId('colony-panel');
  await expect(panel).toBeVisible();

  // The sliders move together: more gathering, every other share less, in proportion.
  const forage = page.getByTestId('work-share-forage');
  const tend = page.getByTestId('work-share-tend');
  const clean = page.getByTestId('work-share-clean');
  await expect(forage).toHaveValue('15');
  await expect(clean).toHaveValue('5');
  lap('await forage.focus();');
  await forage.focus();
  // Page Up: ten percent a press, the others moved in proportion each time (15 → 25 → 35).
  for (let k = 0; k < 2; k++) await page.keyboard.press('PageUp');
  await expect(forage).toHaveValue('35');
  await expect(tend).toHaveValue('8');
  await expect(clean).toHaveValue('4');
  await expect(page.getByTestId('work-share-nurse')).toHaveValue('27');

  // A gather mark where the garden is clicked, in the middle of the view.
  lap("await page.getByTestId('mark-t");
  await page.getByTestId('mark-tool-gather').click();
  await expect(page.getByTestId('mark-tool-gather')).toHaveAttribute('aria-pressed', 'true');
  const canvas = page.getByTestId('game-canvas');
  const box = await canvas.boundingBox();
  if (!box) throw new Error('the canvas is laid out');
  // Left of the centre, on the lawn.
  await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.55);
  await expect(canvas).toHaveCSS('cursor', 'crosshair');
  lap('await page.mouse.down();');
  await page.mouse.down();
  await page.mouse.up();
  lap('const marks = page.getByTestId');
  const marks = page.getByTestId('colony-panel-marks');
  await expect(marks).toContainText('Gyűjtőhely');
  await expect(page.getByTestId('mark-tool-gather')).toHaveAttribute('aria-pressed', 'false');

  // Esc puts an armed tool away.
  await page.getByTestId('mark-tool-avoid').click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('mark-tool-avoid')).toHaveAttribute('aria-pressed', 'false');

  lap("await marks.getByRole('button'");
  await marks.getByRole('button', { name: 'Törlés' }).click();
  await expect(panel).toContainText('Még nincs jelölés.');
  lap('expect(errors).toEqual([]);');
  expect(errors).toEqual([]);
});
