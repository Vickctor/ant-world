import { expect, type Page } from '@playwright/test';

/**
 * CI has no graphics card: the processor draws, and at full pace it left no time for the clicks
 * (ADR-0156). A debug game with the 3D view is drawn this many times a second there.
 */
const CI_DRAWS = 4;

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
  const drawn = url.includes('debug') && !url.includes('scene=off');
  await page.goto(process.env.CI && drawn ? `${url}&draws=${CI_DRAWS}` : url);
  await startColony(page);
}
