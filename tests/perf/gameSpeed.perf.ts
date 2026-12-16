import { expect, type Page, test } from '@playwright/test';

/**
 * The game's speeds with the real scene (MS-01, ADR-0061): 300 ants at 1×, 5× and 20×, first
 * on this machine, then with the CPU throttled 4× (a weaker laptop's). For each: the frame
 * rate, the mean simulation work of a frame, and how fast the garden really ran.
 *
 * Run: `pnpm test:perf gameSpeed` (needs Google Chrome installed).
 */
const SPEEDS = [1, 5, 20] as const;
const SETTLE_MS = 2_000;
const MEASURE_MS = 8_000;

async function measure(page: Page, speed: number) {
  await page.getByTestId(`speed-${speed}`).click();
  await page.waitForTimeout(SETTLE_MS);
  const result = await page.evaluate(async (ms) => {
    const tick = () =>
      Number(document.querySelector<HTMLElement>('[data-testid=debug-tick]')?.dataset.value);
    let frames = 0;
    let on = true;
    const count = () => {
      frames++;
      if (on) requestAnimationFrame(count);
    };
    const from = tick();
    const startedAt = performance.now();
    requestAnimationFrame(count);
    await new Promise((resolve) => setTimeout(resolve, ms));
    on = false;
    const seconds = (performance.now() - startedAt) / 1_000;
    return { fps: frames / seconds, ran: ((tick() - from) * 0.02) / seconds };
  }, MEASURE_MS);
  const work = await page.getByTestId('debug-sim-work').innerText();
  return { ...result, work };
}

test('300 ants at every speed', async ({ page }) => {
  await page.goto('/?debug&seed=42&phase=established&difficulty=normal&ants=300');
  await expect(page.getByTestId('view-switch')).toBeVisible({ timeout: 60_000 });
  const cdp = await page.context().newCDPSession(page);
  for (const throttle of [1, 4]) {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
    for (const speed of SPEEDS) {
      const { fps, ran, work } = await measure(page, speed);
      process.stdout.write(
        `CPU ÷${throttle}, ${speed}×: ${fps.toFixed(1)} fps, garden ${ran.toFixed(2)}×, sim ${work}\n`,
      );
      // The measuring machine keeps every speed up; the throttled one is only reported.
      if (throttle === 1) expect(ran).toBeGreaterThan(speed * 0.9);
    }
  }
});
