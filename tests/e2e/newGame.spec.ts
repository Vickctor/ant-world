import { expect, type Page, test } from '@playwright/test';

/**
 * A new colony (M2-03, ADR-0035): a fresh profile is asked for the colony's and the queen's
 * name and the mode; the choice is saved with the colony, and a new colony can be started over
 * it from the settings.
 */

async function value(page: Page, testId: string): Promise<number> {
  return Number(await page.getByTestId(testId).getAttribute('data-value'));
}

test('the first start asks for the names and the mode, and the colony keeps them', async ({
  page,
}) => {
  await page.goto('/?debug&scene=off');
  const colony = page.getByTestId('new-game-colony');
  await expect(colony).toBeVisible();
  // Kind names are offered, and another on request.
  const offered = await colony.inputValue();
  expect(offered.length).toBeGreaterThan(0);
  await page.getByTestId('new-game-colony-another').click();
  await expect(colony).not.toHaveValue(offered);
  await expect(page.getByTestId('new-game-queen')).not.toHaveValue('');
  await expect(page.getByTestId('new-game-difficulty-normal')).toBeChecked();

  // A name is needed.
  await colony.fill('   ');
  await expect(page.getByTestId('new-game-start')).toBeDisabled();
  await colony.fill('Mohavár');
  await page.getByTestId('new-game-queen').fill('Harmatcsepp');
  await page.getByTestId('new-game-difficulty-kid').check();
  await page.getByTestId('new-game-start').click();

  await expect(page.getByTestId('hud-colony-name')).toHaveText('Mohavár');
  await expect(page.getByTestId('debug-difficulty')).toHaveText('Gyerek');
  await expect(page.getByTestId('debug-queen')).toHaveText('Harmatcsepp');
  await expect(page.getByTestId('debug-started')).toHaveText('új játék');

  // The next start continues it, without asking.
  await page.reload();
  await expect(page.getByTestId('debug-started')).toContainText('mentésből');
  await expect(page.getByTestId('hud-colony-name')).toHaveText('Mohavár');
  await expect(page.getByTestId('debug-difficulty')).toHaveText('Gyerek');
  await expect(page.getByTestId('new-game')).toHaveCount(0);
});

test('a new colony from the settings, asked twice, replaces the running one', async ({ page }) => {
  await page.goto('/?debug&scene=off');
  await page.getByTestId('new-game-colony').fill('Első');
  await page.getByTestId('new-game-start').click();
  await expect(page.getByTestId('hud-colony-name')).toHaveText('Első');

  await page.getByTestId('settings-open').click();
  await expect(page.getByTestId('settings-colony')).toHaveAttribute('data-difficulty', 'normal');
  await expect(page.getByTestId('settings-colony')).toContainText('Első, normál mód');
  await page.getByTestId('settings-new-colony').click();
  await page.getByTestId('settings-new-colony-yes').click();
  // The dialog can be left: the colony goes on.
  await expect(page.getByTestId('new-game')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('new-game')).toHaveCount(0);
  await expect(page.getByTestId('hud-colony-name')).toHaveText('Első');

  await page.getByTestId('settings-open').click();
  await page.getByTestId('settings-new-colony').click();
  await page.getByTestId('settings-new-colony-yes').click();
  await page.getByTestId('new-game-colony').fill('Második');
  await page.getByTestId('new-game-difficulty-realistic').check();
  await page.getByTestId('new-game-start').click();

  await expect(page.getByTestId('hud-colony-name')).toHaveText('Második');
  await expect(page.getByTestId('debug-started')).toHaveText('új játék');
  await expect(page.getByTestId('debug-difficulty')).toHaveText('Valósághű');
  // And that is the colony the next start finds.
  await page.reload();
  await expect(page.getByTestId('hud-colony-name')).toHaveText('Második');
  await expect(page.getByTestId('debug-started')).toContainText('mentésből');

  // The first colony waits on the saves page, and comes back after two yeses (M2-04).
  await page.getByTestId('settings-open').click();
  await page.getByTestId('settings-open-saves').click();
  const previous = page.getByTestId('save-copy-previous');
  await expect(previous).toContainText('az új kolónia előtt');
  await expect(previous).toContainText('Első, normál mód');
  await previous.getByTestId('save-restore-previous').click();
  await previous.getByTestId('save-restore-previous-yes').click();
  await previous.getByTestId('save-restore-previous-yes').click();
  await expect(page.getByTestId('hud-colony-name')).toHaveText('Első');
});

test('the debug URL starts a colony in a mode without asking; its stores can be emptied', async ({
  page,
}) => {
  await page.goto('/?debug&scene=off&seed=42&difficulty=kid');
  await expect(page.getByTestId('debug-difficulty')).toHaveText('Gyerek');
  await expect(page.getByTestId('hud-colony-name')).toHaveCount(0);
  await expect(page.getByTestId('hud-phase')).toHaveText('Kolónia');
  await expect(page.getByRole('meter', { name: 'Cukor' })).toHaveAttribute('value', '100');
  await page.getByTestId('debug-empty-stores').click();
  await expect(page.getByRole('meter', { name: 'Cukor' })).toHaveAttribute('value', '0');
  await page.getByTestId('debug-bio-10000').click();
  await expect.poll(() => value(page, 'debug-hunger')).toBeGreaterThan(0);
  // Nobody dies of it in this mode.
  await expect(page.getByTestId('debug-bodies')).toHaveAttribute('data-value', '0');
});
