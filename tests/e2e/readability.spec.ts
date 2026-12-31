import { expect, type Page, test } from '@playwright/test';
import { readability } from './support/readability';
import { startAt } from './support/startAt';

/**
 * The picture stays readable at the light's extremes (MR-01, docs/ASSETS.md "Olvashatóság"),
 * measured on what is drawn: the nest's walls are at least 0.30 bright and the black ants at
 * most 0.08, and in the garden the ants are clearly darker than the ground under them.
 *
 * `repeat=2` keeps the picture at its full size: on a slow machine the PerfGovernor would halve
 * it, the thin ants would blur into the bright walls, and the test would measure the machine.
 */
const MIN_WALL = 0.3;
const MAX_ANT = 0.08;
const MAX_ANT_OVER_GROUND = 0.5;
/** Fewer readings than this say nothing. */
const ENOUGH = 20;

const LIGHTS = [
  { name: 'dawn', buttons: ['weather-clear', 'time-dawn'], outside: true },
  { name: 'noon', buttons: ['weather-clear', 'time-noon'], outside: true },
  { name: 'midnight', buttons: ['weather-clear', 'time-midnight'], outside: true },
  // In the rain and the snow the ants stay at home.
  { name: 'rain at midnight', buttons: ['weather-rain', 'time-midnight'], outside: false },
  { name: 'snow', buttons: ['season-winter', 'weather-snow', 'time-noon'], outside: false },
] as const;

const click = (page: Page, id: string) =>
  page.getByTestId(id).evaluate((button: HTMLElement) => button.click());

async function zoomIn(page: Page, steps: number): Promise<void> {
  await page.mouse.move(720, 370);
  for (let k = 0; k < steps; k++) await page.mouse.wheel(0, -100);
}

for (const { name, buttons, outside } of LIGHTS) {
  test(`readable: ${name}`, async ({ page }) => {
    test.setTimeout(180_000);
    await startAt(page, '2026-07-01T10:00:00Z');
    await page.goto(
      '/?backend=webgl2&debug&seed=42&phase=established&nest=ready&difficulty=normal&ants=300&repeat=2',
    );
    await expect(page.getByTestId('view-switch')).toBeVisible({ timeout: 60_000 });
    for (const id of [...buttons, 'see-garden']) await click(page, `debug-${id}`);
    await page.addStyleTag({ content: '[data-testid="debug-panel"] { display: none; }' });
    // The light eases to its new state in a few seconds, and the ants come out.
    await zoomIn(page, 9);
    await page.waitForTimeout(10_000);
    await click(page, 'debug-pause');
    if (outside) {
      const garden = await readability(page, '');
      expect(garden.ants).toBeGreaterThan(ENOUGH);
      expect(garden.ant).toBeLessThan(garden.wall * MAX_ANT_OVER_GROUND);
    }
    await click(page, 'view-to-slice');
    await page.waitForTimeout(3_000);
    await zoomIn(page, 5);
    await page.waitForTimeout(8_000);
    const nest = await readability(page, 'chamber');
    await page.screenshot({ path: `test-results/readable-${name.replaceAll(' ', '-')}.png` });
    expect(nest.ants).toBeGreaterThan(ENOUGH);
    expect(nest.walls).toBeGreaterThan(ENOUGH);
    expect(nest.wall).toBeGreaterThanOrEqual(MIN_WALL);
    expect(nest.ant).toBeLessThanOrEqual(MAX_ANT);
  });
}
