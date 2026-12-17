import { expect, test } from '@playwright/test';
import { openActions, openEvent } from './support/actions';
import { openColony } from './support/newColony';

/**
 * The player's squads (MS-05b, ADR-0064): the tool, a click on the lawn, the number of ants;
 * then the squad is selected by its card, sent elsewhere by a click, let go, and disbanded.
 */
test('forms a squad of free ants, commands it, and disbands it', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openColony(page, '/?backend=webgl2&seed=5&debug&nest=ready');
  await page.getByTestId('debug-panel').evaluate((panel) => {
    (panel as HTMLElement).style.display = 'none';
  });
  await openActions(page);
  await page.getByTestId('squad-open').click();
  const canvas = page.getByTestId('game-canvas');
  const box = await canvas.boundingBox();
  if (!box) throw new Error('the canvas is laid out');
  const clickAt = async (x: number, y: number) => {
    await page.mouse.move(box.x + box.width * x, box.y + box.height * y);
    await expect(canvas).toHaveCSS('cursor', 'crosshair');
    await page.mouse.down();
    await page.mouse.up();
  };
  await clickAt(0.35, 0.55);
  await expect(page.getByTestId('squad-plan')).toBeVisible();

  // Only the free ones can go (2 at the start).
  await expect(page.getByTestId('squad-count')).toHaveText('2 hangya');
  await expect(page.getByTestId('squad-more')).toBeDisabled();
  await page.getByTestId('squad-fewer').click();
  await expect(page.getByTestId('squad-count')).toHaveText('1 hangya');
  await page.getByTestId('squad-form').click();
  const card = page.getByTestId('squad-1');
  await expect(card).toHaveAttribute('data-ants', '1');

  // Selected, it goes where the player clicks; Esc lets go of it.
  await openEvent(page, 'squad-1');
  await page.getByTestId('squad-select-1').click();
  await expect(card).toHaveAttribute('data-selected', 'true');
  await clickAt(0.5, 0.65);
  await expect(page.getByTestId('squad-rejected')).toBeHidden();
  await expect(card).toHaveAttribute('data-selected', 'true');
  await page.keyboard.press('Escape');
  await expect(card).toHaveAttribute('data-selected', 'false');

  await page.getByTestId('squad-disband-1').click();
  await expect(card).toBeHidden();
  await expect(page.getByTestId('squad-ended')).toHaveAttribute('data-reason', 'disbanded');

  // Esc puts the tool away.
  await openActions(page);
  await page.getByTestId('squad-open').click();
  await expect(page.getByTestId('squad-cancel')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('squad-cancel')).toBeHidden();
  expect(errors).toEqual([]);
});
