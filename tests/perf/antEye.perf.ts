import { mkdirSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

/**
 * Pictures from an ant's eye (M9-01, ADR-0124): five places in three lights, to
 * perf-results/ant-eye/, for looking at by eye.
 *
 * Run: `pnpm test:perf antEye` (needs Google Chrome installed); `-g medium` takes one tier.
 * What a frame costs there: `pnpm test:perf gameView`.
 */
const OUT_DIR = 'perf-results/ant-eye';
const SETTLE_MS = 3_000;
const SPOTS = ['clearing', 'grass', 'stalk', 'tunnel', 'chamber'] as const;
const LIGHTS = [
  { name: 'noon', buttons: ['debug-weather-clear', 'debug-time-noon'], spots: SPOTS },
  { name: 'midnight', buttons: ['debug-weather-clear', 'debug-time-midnight'], spots: SPOTS },
  { name: 'rain', buttons: ['debug-weather-rain', 'debug-time-noon'], spots: SPOTS.slice(0, 3) },
] as const;

const click = (page: Page, id: string) =>
  page.getByTestId(id).evaluate((button: HTMLElement) => button.click());

for (const tier of ['low', 'medium', 'high'] as const) {
  test(`the places from an ant’s eye, ${tier}`, async ({ page }) => {
    mkdirSync(OUT_DIR, { recursive: true });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(
      (quality) =>
        localStorage.setItem(
          'hangyavilag.settings',
          JSON.stringify({ quality, qualityFrom: 'player' }),
        ),
      tier,
    );
    await page.goto('/?debug&seed=42&phase=established&nest=ready&difficulty=normal&ants=300');
    await expect(page.getByTestId('view-switch')).toBeVisible({ timeout: 60_000 });
    await click(page, 'debug-see-garden');
    await page.addStyleTag({
      content: 'body * { visibility: hidden; } canvas { visibility: visible !important; }',
    });
    // The other lights in one tier only: they differ little between the tiers.
    for (const { name, buttons, spots } of tier === 'medium' ? LIGHTS : LIGHTS.slice(0, 1)) {
      for (const id of buttons) await click(page, id);
      for (const spot of spots) {
        await click(page, `debug-eye-${spot}`);
        await page.waitForTimeout(SETTLE_MS);
        await page.screenshot({ path: `${OUT_DIR}/${name}-${spot}-${tier}.png` });
      }
    }
    expect(errors).toEqual([]);
  });
}
