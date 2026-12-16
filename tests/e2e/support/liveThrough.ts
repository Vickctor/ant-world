import { expect, type Page } from '@playwright/test';

const SMALL = { width: 480, height: 300 };

/**
 * Draws the garden small until the returned function is called: CI draws it with software
 * WebGL, and on a full-size picture the game lives through little in the time a test has.
 */
export async function drawSmall(page: Page): Promise<() => Promise<void>> {
  const size = page.viewportSize();
  await page.setViewportSize(SMALL);
  return async () => {
    if (size) await page.setViewportSize(size);
  };
}

/**
 * Runs the paused or running game on for `ticks` steps of the model, then pauses it. Counting
 * steps and not seconds, every machine gets to the same garden. Needs `?debug`.
 */
export async function liveThrough(page: Page, ticks: number): Promise<void> {
  const tick = async (): Promise<number> =>
    Number((await page.getByTestId('debug-tick').textContent())?.replace(/\D/g, ''));
  const fullSize = await drawSmall(page);
  const until = (await tick()) + ticks;
  await setSpeed(page, '20');
  await expect.poll(tick, { timeout: 120_000 }).toBeGreaterThanOrEqual(until);
  await setSpeed(page, 'pause');
  await fullSize();
}

/** Presses a speed button wherever it is: on a small picture a panel may cover it. */
export async function setSpeed(page: Page, speed: '5' | '20' | 'pause'): Promise<void> {
  await page.getByTestId(`speed-${speed}`).evaluate((b) => (b as HTMLElement).click());
}
