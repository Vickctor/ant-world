import { expect, test } from '@playwright/test';
import { openColony } from './support/newColony';

/** M8-22 (ADR-0168): the nest page counts the chambers, and each one leads to its card. */
test('the nest is on one page', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openColony(page, '/?backend=webgl2&seed=5&nest=ready&debug');
  await page.getByTestId('debug-panel').evaluate((panel) => {
    (panel as HTMLElement).style.display = 'none';
  });

  await page.getByTestId('nest-panel-toggle').click();
  const panel = page.getByTestId('nest-panel');
  await expect(panel).toBeVisible();
  await panel.getByRole('button', { name: /cukor/ }).first().click();
  await expect(page.getByTestId('chamber-card')).toHaveAttribute('data-use', 'store');

  // Only the picked chamber has a sign, until all are asked for.
  const signs = page.locator('[data-testid^="chamber-sign-"]');
  await expect(signs).toHaveCount(1);
  await page.getByTestId('nest-signs-toggle').check();
  await expect.poll(() => signs.count()).toBeGreaterThan(1);
  await page.screenshot({ path: 'test-results/nest-signs-all.png' });
  await page.getByTestId('nest-signs-toggle').uncheck();
  await expect(signs).toHaveCount(1);
  await page.screenshot({ path: 'test-results/nest-panel.png' });

  // The way to a new chamber leads to the buildings.
  await panel.getByTestId('nest-dig').click();
  await expect(page.getByTestId('buildings-sheet')).toBeVisible();
  expect(errors).toEqual([]);
});

/** M8-25 (ADR-0172): a store full of sugar is good news while the colony thrives on it. */
test('plenty of sugar is good news', async ({ page }) => {
  test.setTimeout(300_000);
  await openColony(page, '/?backend=webgl2&seed=5&nest=ready&debug&ants=150');
  await page.getByTestId('debug-panel').evaluate((panel) => {
    (panel as HTMLElement).style.display = 'none';
  });
  await page.getByTestId('nest-panel-toggle').click();
  const panel = page.getByTestId('nest-panel');
  await expect(panel.getByTestId('nest-plenty')).toBeVisible();
  await expect(panel.getByTestId('nest-gauge-sugar')).toHaveAttribute('data-state', 'plenty');
  await panel.getByRole('button', { name: /cukor/ }).first().click();
  await expect(page.getByTestId('chamber-card')).toBeVisible();
  await page.screenshot({ path: 'test-results/nest-plenty.png' });
});

/** M8-25b and M8-23 (ADR-0181, ADR-0182): what a chamber keeps, and giving it another use. */
test('a chamber keeps what it is told, and can be for something else', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openColony(page, '/?backend=webgl2&seed=5&nest=ready&debug&ants=60');
  await page.getByTestId('debug-panel').evaluate((panel) => {
    (panel as HTMLElement).style.display = 'none';
  });
  await page.getByTestId('nest-panel-toggle').click();
  const panel = page.getByTestId('nest-panel');
  const card = page.getByTestId('chamber-card');

  // The only store chamber can give up neither food, nor its use.
  await panel.getByTestId('nest-chamber-0').click();
  await expect(card.getByTestId('chamber-card-keeps-sugar')).toBeDisabled();
  await card.getByTestId('chamber-card-turn').click();
  await expect(card.getByTestId('chamber-card-turn-rest')).toBeDisabled();

  // A chamber without a purpose gets one: a second store. Now the first may choose.
  await panel.getByTestId('nest-chamber--1').click();
  await card.getByTestId('chamber-card-turn').click();
  await card.getByTestId('chamber-card-turn-store').click();
  await expect(panel.getByTestId('nest-group-store').getByRole('button')).toHaveCount(2);
  await panel.getByTestId('nest-chamber-0').click();
  await card.getByTestId('chamber-card-keeps-protein').click();
  await expect(card.getByTestId('chamber-card-keeps-protein')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(card.getByText(/most hordják át/)).toBeVisible();
  await page.screenshot({ path: 'test-results/chamber-keeps.png' });

  // The other one without a purpose becomes a rest chamber: there is room for many more ants.
  await panel.getByTestId('nest-chamber--2').click();
  await card.getByTestId('chamber-card-turn').click();
  await card.getByTestId('chamber-card-turn-rest').click();
  const rest = panel.getByTestId('nest-group-rest');
  await expect(rest).toContainText(/hangyának hely/);
  await rest.getByRole('button').click();
  await expect(card).toHaveAttribute('data-use', 'rest');
  await page.screenshot({ path: 'test-results/chamber-rest.png' });
  expect(errors).toEqual([]);
});
