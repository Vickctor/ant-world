import { expect, type Page, test } from '@playwright/test';

/** A small tablet held sideways, with the browser's own bars taken off (M8-16). */
test.use({ viewport: { width: 1024, height: 690 }, hasTouch: true, isMobile: true });

const GAME = '/?backend=webgl2&debug&seed=42&phase=established&nest=ready&ants=60';

async function open(page: Page): Promise<void> {
  await page.goto(GAME);
  await expect(page.getByTestId('view-switch')).toBeVisible({ timeout: 60_000 });
  await page.addStyleTag({ content: '[data-testid="debug-panel"] { display: none; }' });
  await expect(page.getByTestId('start-loading')).toHaveCount(0, { timeout: 60_000 });
}

/** Fingers down on, over and off the screen, as the browser itself would tell them. */
async function hold(page: Page, testId: string, ms: number): Promise<void> {
  const box = await page.getByTestId(testId).boundingBox();
  if (!box) throw new Error(`${testId} is not drawn`);
  const cdp = await page.context().newCDPSession(page);
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
  await page.waitForTimeout(ms);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test('the console fits a tablet, with buttons a finger can hit', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  // All at once: asking the page button by button takes a minute.
  const buttons = await page.getByTestId('console').evaluate((root) =>
    [...root.querySelectorAll('button')]
      .filter((button) => button.checkVisibility())
      .map((button) => {
        const { left, right, bottom, width, height } = button.getBoundingClientRect();
        return { name: button.dataset.testid, left, right, bottom, width, height };
      }),
  );
  expect(buttons.length).toBeGreaterThan(25);
  const bad = buttons.filter(
    (one) =>
      one.left < 0 || one.right > 1024 || one.bottom > 690 || one.width < 34 || one.height < 30,
  );
  expect(bad).toEqual([]);
});

test('a tool’s prompt turns the shared panel over, and putting it away turns it back', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await open(page);
  const well = page.getByTestId('shared-well');
  await expect(page.getByTestId('work-panel')).toBeVisible();
  await expect(page.getByTestId('selection-panel')).toBeHidden();
  await page.getByTestId('trail-open').tap();
  await expect(page.getByTestId('selection-panel')).toBeVisible();
  await page.getByTestId('well-work').tap();
  await expect(well).toHaveAttribute('data-side', 'work');
  await page.getByTestId('well-selection').tap();
  await page.getByRole('button', { name: /^Mégse/ }).tap();
  await expect(page.getByTestId('work-panel')).toBeVisible();
});

test('a held finger asks what a button does, and counts on at a plus', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  await hold(page, 'trail-open', 700);
  await expect(page.getByTestId('touch-hint')).toContainText('Feromonutat');
  await expect(page.getByTestId('trail-open')).toHaveAttribute('aria-pressed', 'false');
  const count = page.getByTestId('crew-count-forage');
  const before = Number(await count.inputValue());
  await hold(page, 'crew-more-forage', 1_200);
  await expect.poll(async () => Number(await count.inputValue())).toBeGreaterThan(before + 1);
});

test('a tablet held upright is asked to be turned', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  await expect(page.getByTestId('rotate-notice')).toBeHidden();
  await page.setViewportSize({ width: 690, height: 1024 });
  await expect(page.getByTestId('rotate-notice')).toBeVisible();
});
