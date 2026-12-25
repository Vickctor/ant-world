import { expect, test } from '@playwright/test';
import { openColony } from './support/newColony';

test('the settings page scrolls to its last row in a low window', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 520 });
  await openColony(page, '/?backend=webgl2&seed=5&nest=ready&debug&scene=off');
  await page.getByTestId('settings-open').click();
  const panel = page.getByTestId('settings');
  const box = await panel.boundingBox();
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(520);

  // The wheel, as a player would: scrolling by script would also move a page that cannot scroll.
  const last = panel.getByRole('button').last();
  await expect(last).not.toBeInViewport();
  await page.getByTestId('settings-follow-day').hover();
  await page.mouse.wheel(0, 2000);
  await expect(last).toBeInViewport({ ratio: 1 });
  await expect(panel.getByRole('button', { name: 'Bezárás' })).toBeInViewport();
  await page.screenshot({ path: 'test-results/settings-low-window.png' });
});

test('thrifty drawing can be turned off and on, and stays so after a reload', async ({ page }) => {
  const url = '/?backend=webgl2&seed=5&nest=ready&debug&scene=off';
  await openColony(page, url);
  const toggle = page.getByTestId('settings-sparing');
  await page.getByTestId('settings-open').click();
  await expect(toggle).toBeChecked();
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await page.goto(url);
  await page.getByTestId('settings-open').click();
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await expect(toggle).toBeChecked();
});

test('fewer frames are kept on the device', async ({ page }) => {
  const url = '/?backend=webgl2&seed=5&nest=ready&debug&scene=off';
  await openColony(page, url);
  const toggle = page.getByTestId('settings-half-rate');
  await page.getByTestId('settings-open').click();
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await page.goto(url);
  await page.getByTestId('settings-open').click();
  await expect(toggle).toBeChecked();
});

test('a problem can be told: the words and the facts go to the clipboard', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openColony(page, '/?backend=webgl2&seed=5&nest=ready&debug&scene=off');
  await page.getByTestId('settings-open').click();
  // What will be copied can be read before.
  await page.getByText('Ez kerül bele').click();
  await expect(page.getByTestId('feedback-report')).toContainText('Minőség: alacsony');
  // A space or a J in the words is not the game's key.
  await page.getByTestId('feedback-words').click();
  await page.keyboard.type('Jaj, szaggat az erdő');
  await expect(page.getByTestId('feedback-words')).toHaveValue('Jaj, szaggat az erdő');
  await page.getByTestId('feedback-copy').click();
  await expect(page.getByTestId('feedback-state')).toHaveAttribute('data-copied', 'yes');
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain('Jaj, szaggat az erdő');
  expect(copied).toContain('Változat: ');
});

test('where copying is refused, the whole text is there to select', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
  });
  await openColony(page, '/?backend=webgl2&seed=5&nest=ready&debug&scene=off');
  await page.getByTestId('settings-open').click();
  await page.getByTestId('feedback-words').fill('Eltűnt a királynő');
  await page.getByTestId('feedback-copy').click();
  await expect(page.getByTestId('feedback-state')).toHaveAttribute('data-copied', 'refused');
  await expect(page.getByTestId('feedback-report')).toBeVisible();
  await expect(page.getByTestId('feedback-report')).toContainText('Eltűnt a királynő');
});
