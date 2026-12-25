import { mkdirSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

/**
 * Pictures of the game at the light's extremes (MR-01): dawn, noon, midnight, rain and snow, in
 * the garden near and far, and in the nest; to perf-results/looks/, for looking at by eye.
 *
 * Run: `pnpm test:perf looks` (needs Google Chrome installed); `HV_TIER=low|medium|high`.
 */
const OUT_DIR = 'perf-results/looks';
const TIER = process.env.HV_TIER ?? 'medium';
const BACKEND = process.env.HV_BACKEND === 'webgl2' ? 'webgl2' : 'webgpu';
const SETTLE_MS = 4_000;

const LIGHTS = [
  { name: 'dawn', buttons: ['debug-weather-clear', 'debug-time-dawn'] },
  { name: 'noon', buttons: ['debug-weather-clear', 'debug-time-noon'] },
  { name: 'midnight', buttons: ['debug-weather-clear', 'debug-time-midnight'] },
  { name: 'rain', buttons: ['debug-weather-rain', 'debug-time-noon'] },
  { name: 'snow', buttons: ['debug-season-winter', 'debug-weather-snow', 'debug-time-noon'] },
] as const;

const click = (page: Page, id: string) =>
  page.getByTestId(id).evaluate((button: HTMLElement) => button.click());

for (const { name, buttons } of LIGHTS) {
  test(`${name}`, async ({ page }) => {
    mkdirSync(OUT_DIR, { recursive: true });
    await page.addInitScript(
      (quality) =>
        localStorage.setItem(
          'hangyavilag.settings',
          JSON.stringify({ quality, qualityFrom: 'player' }),
        ),
      TIER,
    );
    await page.goto(
      `/?debug&seed=42&phase=established&nest=ready&difficulty=normal&ants=300&backend=${BACKEND}`,
    );
    await expect(page.getByTestId('view-switch')).toBeVisible({ timeout: 60_000 });
    for (const id of [...buttons, 'debug-see-garden']) await click(page, id);
    await page.addStyleTag({ content: '[data-testid="debug-panel"] { visibility: hidden; }' });
    const shoot = async (view: string) => {
      await page.waitForTimeout(SETTLE_MS);
      await page.screenshot({ path: `${OUT_DIR}/${name}-${view}-${TIER}.png` });
    };
    await shoot('garden');
    await page.mouse.move(960, 400);
    for (let k = 0; k < 16; k++) await page.mouse.wheel(0, -100);
    await shoot('close');
    await click(page, 'view-to-slice');
    await shoot('nest');
  });
}
