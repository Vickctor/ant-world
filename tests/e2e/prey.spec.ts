import { expect, type Page, test } from '@playwright/test';
import { openColony } from './support/newColony';

/** Clicks whatever can be clicked in the garden until an insect's card opens. */
async function openCard(page: Page): Promise<boolean> {
  const canvas = page.getByTestId('game-canvas');
  const box = await canvas.boundingBox();
  if (!box) throw new Error('the canvas is laid out');
  for (let y = box.height * 0.25; y < box.height * 0.85; y += 12) {
    for (let x = 20; x < box.width * 0.75; x += 14) {
      await page.mouse.move(box.x + x, box.y + y);
      const cursor = await canvas.evaluate((element) => (element as HTMLElement).style.cursor);
      if (cursor !== 'pointer') continue;
      await page.mouse.down();
      await page.mouse.up();
      if (await page.getByTestId('prey-card').count()) return true;
      await page.keyboard.press('Escape');
    }
  }
  return false;
}

/** The garden's living insects (MS-08, ADR-0064): one is clicked, and its card opens. */
test('opens the card of an insect in the garden', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openColony(page, '/?backend=webgl2&seed=5&debug');
  for (let k = 0; k < 10; k++) {
    await page.getByTestId('debug-prey-beetle').evaluate((b) => (b as HTMLElement).click());
  }
  await page.getByTestId('debug-panel').evaluate((panel) => {
    (panel as HTMLElement).style.display = 'none';
  });
  // The beetles run in from the garden's edge.
  await page.getByTestId('speed-5').click();
  await page.waitForTimeout(12_000);
  await page.getByTestId('speed-pause').click();

  expect(await openCard(page)).toBe(true);
  const card = page.getByTestId('prey-card');
  await expect(card).toHaveAttribute('data-kind', /^(beetle|nymph|larva|caterpillar)$/);
  await expect(page.getByTestId('prey-card-doing')).not.toBeEmpty();
  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();
  expect(errors).toEqual([]);
});
