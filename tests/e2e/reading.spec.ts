import { expect, type Page, test } from '@playwright/test';
import { openColony } from './support/newColony';

/** The interface's polish (M11-03, ADR-0186): the letters' size, the texts' level, the keys. */

async function settings(page: Page): Promise<void> {
  await page.getByTestId('settings-open').click();
}

test('the letters grow with the bars, stay so after a reload, and nothing sticks out', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await openColony(page, '/?debug&scene=off');
  const console = page.getByTestId('console');
  const before = (await console.boundingBox())?.height ?? 0;
  await settings(page);
  await page.getByTestId('settings-text-size-largest').click();
  await settings(page);
  await expect.poll(async () => (await console.boundingBox())?.height ?? 0).toBeGreaterThan(before);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-text', 'largest');
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(wide).toBeLessThanOrEqual(0);
});

test('a page opens and closes with its key, but not while the player writes', async ({
  page,
}) => {
  await openColony(page, '/?debug&scene=off');
  for (const [key, button] of [
    ['k', 'queen-panel-toggle'],
    ['j', 'journal-open'],
  ] as const) {
    await page.keyboard.press(key);
    await expect(page.getByTestId(button)).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press(key);
    await expect(page.getByTestId(button)).toHaveAttribute('aria-expanded', 'false');
  }
  await settings(page);
  await page.getByTestId('feedback-words').fill('');
  await page.getByTestId('feedback-words').press('j');
  await expect(page.getByTestId('journal-open')).toHaveAttribute('aria-expanded', 'false');
});

test('the guide tells simply where the player asked for simple texts', async ({ page }) => {
  await openColony(page, '/?debug&scene=off');
  await page.addStyleTag({ content: '[data-testid="debug-panel"] { display: none; }' });
  await settings(page);
  await page.getByTestId('settings-guide').click();
  const full = await page.getByTestId('guide').innerText();
  await settings(page);
  await page.getByTestId('settings-text-level-simple').click();
  await settings(page);
  await expect.poll(() => page.getByTestId('guide').innerText()).not.toBe(full);
});

test('a device that asks for less motion gets it from the first start', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openColony(page, '/?debug&scene=off');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'calm');
});
