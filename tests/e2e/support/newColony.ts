import { expect, type Page } from '@playwright/test';

/**
 * A fresh browser profile has no colony yet: the game asks about a new one first (M2-03).
 * Answers the dialog with the offered names and the mode marked, where it shows, and waits for
 * the HUD. A profile with a save goes straight on.
 */
export async function startColony(page: Page): Promise<void> {
  const start = page.getByTestId('new-game-start');
  const hud = page.getByTestId('hud-phase');
  await expect(start.or(hud)).toBeVisible();
  if (await start.isVisible()) await start.click();
  await expect(hud).toBeVisible();
}

/** Opens the game at `url` and starts the offered colony if the profile has none. */
export async function openColony(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await startColony(page);
}
