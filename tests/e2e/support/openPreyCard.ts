import type { Page } from '@playwright/test';
import { liveThrough } from './liveThrough';

/** How often the garden may run on for an insect to come into view. */
const ROUNDS = 8;

/**
 * Clicks whatever can be clicked in the garden until an insect's card opens. While none is in
 * view the garden runs on; all are shown, though no ant has met them (MS-04). The game is to be paused, and is when this returns. Needs `?debug`.
 */
export async function openPreyCard(page: Page): Promise<boolean> {
  const card = page.getByTestId('prey-card');
  for (let round = 0; round < ROUNDS; round++) {
    await page.getByTestId('debug-see-garden').evaluate((b) => (b as HTMLElement).click());
    await liveThrough(page, 20);
    for (let from = 0; from >= 0; ) {
      from = await clickNext(page, from);
      if (from < 0) break;
      const opened = card.waitFor({ state: 'visible', timeout: 2_000 });
      if (await opened.then(() => true).catch(() => false)) return true;
      // An ant or food: let go of it, and look on from there.
      await page.keyboard.press('Escape');
    }
    await liveThrough(page, 1_000);
  }
  return false;
}

/**
 * Clicks the next place from the `from`th on where the pointer turns into a hand, all in one
 * go in the page: a round trip for every place would take minutes with software WebGL. Returns
 * where to look on from, or -1 when there is no more.
 */
async function clickNext(page: Page, from: number): Promise<number> {
  return page.getByTestId('game-canvas').evaluate((element, start) => {
    const canvas = element as HTMLCanvasElement;
    const rect = canvas.getBoundingClientRect();
    const step = 8;
    const columns = Math.floor((rect.width - 40) / step);
    const rows = Math.floor((rect.height - 40) / step);
    for (let k = start; k < columns * rows; k++) {
      const x = rect.left + 20 + (k % columns) * step;
      const y = rect.top + 20 + Math.floor(k / columns) * step;
      // Where a panel covers the garden, a player could not click it.
      if (document.elementFromPoint(x, y) !== canvas) continue;
      const at = { clientX: x, clientY: y, bubbles: true, pointerId: 1, isPrimary: true };
      canvas.dispatchEvent(new PointerEvent('pointermove', { ...at, buttons: 0 }));
      if (canvas.style.cursor !== 'pointer') continue;
      canvas.dispatchEvent(new PointerEvent('pointerdown', { ...at, button: 0, buttons: 1 }));
      canvas.dispatchEvent(new PointerEvent('pointerup', { ...at, button: 0, buttons: 0 }));
      // Past the thing just clicked.
      return k + 4;
    }
    return -1;
  }, from);
}
