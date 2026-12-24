import { expect, type Page, test } from '@playwright/test';
import { openColony } from './support/newColony';
import { startAt } from './support/startAt';

/**
 * Clicks, all in one go in the page, every place of the canvas where the pointer turns into a
 * hand, until `testId` shows; true if it did. A round trip per place would take minutes.
 */
async function clickUntil(page: Page, testId: string, text = ''): Promise<boolean> {
  return page.getByTestId('game-canvas').evaluate(
    async (element, [id, wanted]) => {
      const canvas = element as HTMLCanvasElement;
      const rect = canvas.getBoundingClientRect();
      for (let y = rect.top + 20; y < rect.bottom - 20; y += 8) {
        for (let x = rect.left + 20; x < rect.right - 20; x += 8) {
          if (document.elementFromPoint(x, y) !== canvas) continue;
          const at = { clientX: x, clientY: y, bubbles: true, pointerId: 1, isPrimary: true };
          canvas.dispatchEvent(new PointerEvent('pointermove', { ...at, buttons: 0 }));
          if (canvas.style.cursor !== 'pointer') continue;
          canvas.dispatchEvent(new PointerEvent('pointerdown', { ...at, button: 0, buttons: 1 }));
          canvas.dispatchEvent(new PointerEvent('pointerup', { ...at, button: 0, buttons: 0 }));
          await new Promise((resolve) => setTimeout(resolve, 100));
          const card = document.querySelector(`[data-testid="${id}"]`);
          if (card?.textContent?.includes(wanted)) return true;
        }
      }
      return false;
    },
    [testId, text] as const,
  );
}

/**
 * The winter (M4-02b, ADR-0081): when the nest grows colder than 10 °C, the season's news tells
 * it, the idle workers gather in the warmest chamber and its card says so; a click on a garden
 * plant opens its card.
 */
test('the colony winters in its warmest chamber, and a plant has a card', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await startAt(page, '2026-07-01T10:00:00Z');
  await openColony(page, '/?backend=webgl2&seed=5&debug&phase=established&nest=ready');
  await expect(page.getByTestId('view-switch')).toHaveAttribute('data-view', 'garden', {
    timeout: 20_000,
  });
  // The colony has looked at its chambers once, in the summer…
  const tick = async () =>
    Number((await page.getByTestId('debug-tick').textContent())?.replace(/\D/g, ''));
  await expect.poll(tick, { timeout: 60_000 }).toBeGreaterThan(100);
  // …when the debug panel turns the garden's year to winter: the nest grows cold.
  await page.getByTestId('debug-season-winter').click();
  await expect(page.getByTestId('season-notice')).toHaveAttribute('data-kind', 'winterBegan', {
    timeout: 60_000,
  });
  await page.screenshot({ path: 'test-results/winter-notice.png' });
  await page.getByTestId('debug-panel').evaluate((panel) => {
    (panel as HTMLElement).style.display = 'none';
  });
  await page.getByTestId('debug-see-garden').evaluate((b) => (b as HTMLElement).click());
  expect(await clickUntil(page, 'plant-card')).toBe(true);
  await page.screenshot({ path: 'test-results/winter-plant.png' });
  await page.keyboard.press('Escape');
  await page.getByTestId('view-to-slice').click();
  await expect(page.getByTestId('view-switch')).toHaveAttribute('data-view', 'slice');
  // The camera's move to the slice ends first; on a slow machine, it may take a few tries.
  let found = false;
  for (let k = 0; k < 4 && !found; k++) {
    await page.waitForTimeout(2_000);
    found = await clickUntil(page, 'chamber-card', 'Itt telel a kolónia');
  }
  expect(found).toBe(true);
  await expect(page.getByTestId('chamber-card-winter')).toBeVisible();
  await page.screenshot({ path: 'test-results/winter-chamber.png' });
  expect(errors).toEqual([]);
});
