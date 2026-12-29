import type { Page } from '@playwright/test';
import { liveThrough } from './liveThrough';

/** How often the garden may run on for an insect to come into view. */
const ROUNDS = 8;

/**
 * Clicks whatever can be clicked in the garden until an insect's card opens. While none is in
 * view the garden runs on; all are shown, though no ant has met them (MS-04). The game is to be paused, and is when this returns. Needs `?debug`.
 */
export async function openPreyCard(page: Page): Promise<boolean> {
  for (let round = 0; round < ROUNDS; round++) {
    await page.getByTestId('debug-see-garden').evaluate((b) => (b as HTMLElement).click());
    await liveThrough(page, 20);
    if (await clickThrough(page)) return true;
    await liveThrough(page, 1_000);
  }
  return false;
}

/**
 * Clicks, all in one go in the page, every place where the pointer turns into a hand, until an
 * insect's card opens: a round trip for every place would take minutes with software WebGL, and
 * since the forest (M7-02) a big plant alone is hundreds of such places. Only an
 * insect's places count, by the canvas's `data-over`; any other card is let go of as soon as it
 * shows. True when an insect's card is open.
 */
async function clickThrough(page: Page): Promise<boolean> {
  return page.getByTestId('game-canvas').evaluate(async (element) => {
    const canvas = element as HTMLCanvasElement;
    const rect = canvas.getBoundingClientRect();
    const step = 8;
    const columns = Math.floor((rect.width - 40) / step);
    const rows = Math.floor((rect.height - 40) / step);
    const frame = () => new Promise((done) => requestAnimationFrame(() => done(null)));
    const open = (id: string) => document.querySelector(`[data-testid="${id}"]`) !== null;
    const cards = ['prey-card', 'plant-card', 'ant-card', 'food-card', 'thing-card'];
    const anyCard = () => cards.some(open);
    for (let k = 0; k < columns * rows; k++) {
      const x = rect.left + 20 + (k % columns) * step;
      const y = rect.top + 20 + Math.floor(k / columns) * step;
      // Where a panel covers the garden, a player could not click it.
      if (document.elementFromPoint(x, y) !== canvas) continue;
      const at = { clientX: x, clientY: y, bubbles: true, pointerId: 1, isPrimary: true };
      canvas.dispatchEvent(new PointerEvent('pointermove', { ...at, buttons: 0 }));
      if (canvas.style.cursor !== 'pointer') continue;
      // Food, a plant, a forest thing (M5-02e) or an ant: none an insect, and the camera would go
      // along with an ant, to where there may be no insect at all.
      if (canvas.dataset.over !== 'prey') continue;
      canvas.dispatchEvent(new PointerEvent('pointerdown', { ...at, button: 0, buttons: 1 }));
      canvas.dispatchEvent(new PointerEvent('pointerup', { ...at, button: 0, buttons: 0 }));
      // Waiting the full six frames on every plant took minutes in the forest's clearing.
      for (let f = 0; f < 6 && !anyCard(); f++) await frame();
      if (open('prey-card')) return true;
      // Another card after all: let go of it, and look on past it.
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await frame();
      k += 3;
    }
    return false;
  });
}
