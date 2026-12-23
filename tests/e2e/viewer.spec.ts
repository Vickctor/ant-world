import { expect, type Page, test } from '@playwright/test';

/**
 * The asset viewer (/?viewer=…) loads the built props through the game's loader, shows a
 * placeholder for a model that fails to load, and switches to the placeholders on request.
 * The CI renders in software, so the timeouts are generous.
 */

const PROPS = [
  'honeydew_drop',
  'dead_insect',
  'biscuit_crumb',
  'seeds',
  'apple_slice',
  'soil_pellet',
  'waste',
  'pebble',
  'puddle',
];

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

async function statuses(page: Page): Promise<string[]> {
  return page
    .getByTestId('viewer-item')
    .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-status') ?? ''));
}

test('the viewer loads every prop of the group', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await page.goto('/?viewer=props&backend=webgl2');
  await expect(page.getByTestId('viewer-panel')).toHaveAttribute('data-status', 'running', {
    timeout: 30_000,
  });
  const rows = page.getByTestId('viewer-item');
  await expect(rows).toHaveCount(PROPS.length);
  expect(await rows.evaluateAll((all) => all.map((row) => row.getAttribute('data-id')))).toEqual(
    PROPS,
  );
  await expect.poll(() => statuses(page), { timeout: 20_000 }).toEqual(PROPS.map(() => 'ready'));

  const insect = page.locator('[data-testid="viewer-item"][data-id="dead_insect"]');
  const modelText = await insect.textContent();
  await page.getByTestId('viewer-placeholders').check();
  await expect(insect).not.toHaveText(modelText ?? '', { timeout: 5_000 });
  await page.getByTestId('viewer-placeholders').uncheck();
  await expect(insect).toHaveText(modelText ?? '', { timeout: 5_000 });
  expect(errors).toEqual([]);
});

test('one prop shows its three levels of detail', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await page.goto('/?viewer=pebble&backend=webgl2');
  const rows = page.getByTestId('viewer-item');
  await expect(rows).toHaveCount(3, { timeout: 30_000 });
  await expect.poll(() => statuses(page), { timeout: 20_000 }).toEqual(['ready', 'ready', 'ready']);
  await expect(rows.nth(0)).toContainText('LOD0');
  await expect(rows.nth(2)).toContainText('LOD2');
  expect(errors).toEqual([]);
});

test('a model that fails to load leaves its placeholder', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await page.route('**/assets/models/props.*.glb', (route) => route.abort());
  await page.goto('/?viewer=props&backend=webgl2');
  await expect(page.getByTestId('viewer-panel')).toHaveAttribute('data-status', 'running', {
    timeout: 30_000,
  });
  await expect.poll(() => statuses(page), { timeout: 20_000 }).toEqual(PROPS.map(() => 'failed'));
  await expect(page.getByTestId('viewer-item').first()).toContainText('hiba, helyettesítő');
  expect(errors).toEqual([]);
});

test('the worker ant loads its four levels and walks', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await page.goto('/?viewer=ant_worker&backend=webgl2&cam=game');
  const rows = page.getByTestId('viewer-item');
  await expect(rows).toHaveCount(4, { timeout: 30_000 });
  await expect
    .poll(() => statuses(page), { timeout: 20_000 })
    .toEqual(['ready', 'ready', 'ready', 'ready']);
  await expect(rows.nth(0)).toContainText('dolgozó hangya · LOD0');
  await expect(page.getByTestId('viewer-clip-idle')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('viewer-clip-walk').click();
  await expect(page.getByTestId('viewer-clip-walk')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('viewer-panel')).toContainText('nem szabad csúszniuk');
  expect(errors).toEqual([]);
});

test('a missing bone table leaves the ant’s placeholder', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await page.route('**/assets/anim/ant_worker.*.bin', (route) => route.abort());
  await page.goto('/?viewer=ant_worker&backend=webgl2');
  await expect
    .poll(() => statuses(page), { timeout: 30_000 })
    .toEqual(['failed', 'failed', 'failed']);
  expect(errors).toEqual([]);
});
