import { expect, type Page, test } from '@playwright/test';

/**
 * The guided introduction (M11-01, ADR-0184): a new player's colony starts with the journal's
 * notes, which see what the player does; it goes on after a reload, and comes back from the
 * settings.
 */

const note = (page: Page) => page.getByTestId('guide');

/** The debug URL's colonies get no guide by themselves: it is asked for in the settings. */
async function askForGuide(page: Page): Promise<void> {
  // The debug panel lies over the note's corner.
  await page.addStyleTag({ content: '[data-testid="debug-panel"] { display: none; }' });
  await page.getByTestId('settings-open').click();
  await page.getByTestId('settings-guide').click();
}

test('greets the player of a new colony, and can be put away', async ({ page }) => {
  test.slow();
  await page.goto('/');
  await page.getByTestId('new-game-start').click();
  await expect(note(page)).toHaveAttribute('data-note', 'welcome', { timeout: 90_000 });
  await page.getByTestId('guide-leave').click();
  await expect(note(page)).toHaveCount(0);
});

test('leads from note to note, seeing what the player does', async ({ page }) => {
  await page.goto('/?debug&scene=off');
  await page.getByTestId('new-game-start').click();
  await expect(page.getByTestId('console')).toBeVisible();
  await expect(note(page)).toHaveCount(0);
  await askForGuide(page);
  await expect(note(page)).toHaveAttribute('data-note', 'welcome');
  const next = page.getByTestId('guide-next');
  const turnTo = async (id: string) => {
    while ((await note(page).getAttribute('data-note')) !== id) await next.click();
  };

  await turnTo('stores');
  await expect(note(page)).toHaveAttribute('data-done', 'false');
  await page.getByTestId('hud-need-sugar-explain').click();
  await expect(page.getByTestId('guide-done')).toBeVisible();

  await turnTo('speed');
  await page.getByTestId('speed-5').click();
  await expect(page.getByTestId('guide-done')).toBeVisible();

  // The place is kept on the device.
  await page.reload();
  await expect(note(page)).toHaveAttribute('data-note', 'speed');
  await page.addStyleTag({ content: '[data-testid="debug-panel"] { display: none; }' });

  await turnTo('journal');
  await page.keyboard.press('j');
  await page.keyboard.press('Escape');
  await turnTo('ready');
  await next.click();
  await expect(note(page)).toHaveCount(0);

  // Had once, it does not come back by itself; the settings bring it back.
  await page.reload();
  await expect(page.getByTestId('console')).toBeVisible();
  await expect(note(page)).toHaveCount(0);
  await askForGuide(page);
  await expect(note(page)).toHaveAttribute('data-note', 'welcome');
});

for (const [date, first] of [
  ['2027-01-15', 'winterWelcome'],
  ['2027-08-01', 'foundingWelcome'],
  ['2027-04-10', 'springWelcome'],
] as const) {
  test(`a colony started on ${date} begins with its own note`, async ({ page }) => {
    await page.goto(`/?debug&scene=off&date=${date}`);
    await page.getByTestId('new-game-year-real').check();
    await page.getByTestId('new-game-start').click();
    await expect(page.getByTestId('console')).toBeVisible();
    await askForGuide(page);
    await expect(note(page)).toHaveAttribute('data-note', first);
  });
}
