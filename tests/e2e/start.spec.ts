import { expect, type Page, test } from '@playwright/test';
import { startColony } from './support/newColony';

/**
 * The start page and the profile (MF-02a). Without `?debug`, as a player opens the game: the
 * debug URL goes straight on with the saved colony.
 */
const GAME = '/?backend=webgl2';
test.setTimeout(180_000);

async function found(page: Page, name: string): Promise<void> {
  await page.goto(GAME);
  await page.getByTestId('new-game-colony').fill(name);
  await startColony(page);
  await expect(page.getByTestId('start-loading')).toHaveCount(0, { timeout: 60_000 });
}

test('the next start asks first: go on, or a new colony that keeps the old one', async ({
  page,
}) => {
  await found(page, 'Mohavár');
  await page.getByTestId('profile-open').click();
  await page.getByTestId('profile-name').fill('Viola');
  await page.getByTestId('profile-picture-queen').check();
  await page.getByTestId('profile-to-start').click();

  // The page knows the player and the colony, and goes on with it.
  const start = page.getByTestId('start-page');
  await expect(start).toContainText('Szia, Viola!');
  await expect(start.locator('img[data-picture="queen"]')).toBeVisible();
  const goOn = page.getByTestId('start-continue');
  await expect(goOn).toContainText('Mohavár');
  await expect(goOn).toContainText('1. nap · 10 dolgozó');
  await goOn.click();
  await expect(page.getByTestId('hud-colony-name')).toHaveText('Mohavár');

  // A new colony is asked twice; leaving it changes nothing.
  await page.reload();
  await page.getByTestId('start-new-game').click();
  await page.getByTestId('start-new-game-no').click();
  await page.getByTestId('start-new-game').click();
  await page.getByTestId('start-new-game-yes').click();
  await page.getByTestId('new-game-colony').fill('Második');
  await page.getByTestId('new-game-start').click();
  await expect(page.getByTestId('hud-colony-name')).toHaveText('Második');
  await expect(page.getByTestId('start-loading')).toHaveCount(0, { timeout: 60_000 });

  // The first waits among the saves; brought back, the game goes straight on with it.
  await page.getByTestId('settings-open').click();
  await page.getByTestId('settings-open-saves').click();
  const previous = page.getByTestId('save-copy-previous');
  await expect(previous).toContainText('Mohavár');
  await previous.getByTestId('save-restore-previous').click();
  await previous.getByTestId('save-restore-previous-yes').click();
  await previous.getByTestId('save-restore-previous-yes').click();
  await expect(page.getByTestId('hud-colony-name')).toHaveText('Mohavár');
  await expect(start).toHaveCount(0);
});
