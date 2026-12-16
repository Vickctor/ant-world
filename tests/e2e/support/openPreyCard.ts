import type { Page } from '@playwright/test';

/** Clicks whatever can be clicked in the garden until an insect's card opens. */
export async function openPreyCard(page: Page): Promise<boolean> {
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
