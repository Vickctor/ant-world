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
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  // The ready dug nest's colony (M3-04): one in fresh soil puts its spare workers to digging.
  await openColony(page, '/?backend=webgl2&seed=5&nest=ready&debug');
  await page.getByTestId('debug-panel').evaluate((panel) => {
    (panel as HTMLElement).style.display = 'none';
  });
  await expect(page.getByTestId('view-switch')).toHaveAttribute('data-view', 'garden', {
    timeout: 20_000,
  });
  await page.getByTestId('colony-panel-open').click();
  const panel = page.getByTestId('colony-panel');
  await expect(panel).toBeVisible();

  // A row takes from the free workers and gives back to them; the others stay (MS-01b).
  const count = (kind: string) => page.getByTestId(`crew-count-${kind}`);
  const free = page.getByTestId('crew-free');
  await expect(free).toHaveAttribute('data-count', '2');
  await expect(count('forage')).toHaveValue('2');
  await page.getByTestId('crew-more-forage').click();
  await expect(count('forage')).toHaveValue('3');
  await expect(free).toHaveAttribute('data-count', '1');
  // The arrows stop where the free ones run out; there is no slider beside them.
  await expect(page.getByTestId('work-share-forage')).toHaveCount(0);
  await page.getByTestId('crew-more-forage').click({ modifiers: ['Shift'] });
  await expect(count('forage')).toHaveValue('4');
  await expect(free).toHaveAttribute('data-count', '0');
  await expect(page.getByTestId('crew-more-tend')).toBeDisabled();
  await expect(count('tend')).toHaveValue('1');
  await expect(count('nurse')).toHaveValue('4');
  await page.getByTestId('crew-less-nurse').click();
  await expect(count('nurse')).toHaveValue('3');
  await expect(free).toHaveAttribute('data-count', '1');

  // The number can be typed: more than there are free is taken as all of them; Esc drops it.
  await count('forage').click();
  await page.keyboard.type('1');
  await page.keyboard.press('Enter');
  await expect(count('forage')).toHaveValue('1');
  await expect(free).toHaveAttribute('data-count', '4');
  await count('forage').fill('99');
  await count('forage').blur();
  await expect(count('forage')).toHaveValue('5');
  await expect(free).toHaveAttribute('data-count', '0');
  await count('forage').fill('0');
  await page.keyboard.press('Escape');
  await expect(count('forage')).toHaveValue('5');
  await expect(panel).toBeVisible();
  await count('forage').fill('4');
  await page.keyboard.press('Enter');
  await expect(free).toHaveAttribute('data-count', '1');

  // The other way, from the settings (MS-01c): sliders in percent, without arrows.
  await page.getByTestId('settings-open').click();
  await page.getByTestId('settings-crew-unit-percent').click();
  await page.getByTestId('settings-open').click();
  await expect(page.getByTestId('crew-more-forage')).toHaveCount(0);
  await expect(count('forage')).toHaveText('33%');
  await page.getByTestId('work-share-forage').focus();
  await page.keyboard.press('End');
  await expect(count('forage')).toHaveText('42%');
  await expect(free).toHaveAttribute('data-count', '0');
  await expect(count('nurse')).toHaveText('25%');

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
