import { expect, type Page, test } from '@playwright/test';

/**
 * The cost of a frame of the real game (M7-03a, ADR-0108) from three distances: the clearing,
 * the 2 m forest, and the whole 20 m one. CPU: the time spent in the frame's own callbacks.
 * GPU: from the frame's last submit until its work is done, so it
 * holds a little waiting too; good for comparing two versions, not as an exact cost.
 *
 * Run: `pnpm test:perf gameView` (needs Google Chrome installed).
 */
const VIEWS = [
  { name: 'clearing', wheel: 0 },
  { name: '2 m forest', wheel: 1_500 },
  { name: 'whole forest', wheel: 6_000 },
] as const;
const EXPLORED_VIEWS = [
  { name: 'whole forest', wheel: 6_000 },
  { name: 'close, beyond the 2 m', wheel: -2_800 },
] as const;
const SETTLE_MS = 2_500;
const MEASURE_MS = 4_000;

interface FrameProbe {
  cpu: number[];
  gpu: number[];
}
declare global {
  interface Window {
    __hvFrames?: FrameProbe;
  }
}

/** Times every animation frame's callbacks, and how long the GPU works after the last submit. */
function installProbe(): void {
  const probe: FrameProbe = { cpu: [], gpu: [] };
  window.__hvFrames = probe;
  let frame = -1;
  let spent = 0;
  let queue: GPUQueue | null = null;
  const submit = GPUQueue.prototype.submit;
  GPUQueue.prototype.submit = function (buffers) {
    queue = this;
    return submit.call(this, buffers);
  };
  const request = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback) =>
    request((now) => {
      if (now !== frame) {
        if (frame >= 0) probe.cpu.push(spent);
        frame = now;
        spent = 0;
      }
      queue = null;
      const from = performance.now();
      callback(now);
      const to = performance.now();
      spent += to - from;
      const used = queue as GPUQueue | null;
      used?.onSubmittedWorkDone().then(() => probe.gpu.push(performance.now() - to));
    });
}

const at = (values: readonly number[], share: number): string =>
  ([...values].sort((a, b) => a - b)[Math.floor(values.length * share)] ?? Number.NaN).toFixed(2);

async function measure(page: Page): Promise<string> {
  await page.evaluate(() => {
    if (window.__hvFrames) Object.assign(window.__hvFrames, { cpu: [], gpu: [] });
  });
  await page.waitForTimeout(MEASURE_MS);
  const frames = await page.evaluate(() => window.__hvFrames);
  const { cpu, gpu } = frames ?? { cpu: [], gpu: [] };
  expect(cpu.length).toBeGreaterThan(20);
  return `cpu ${at(cpu, 0.5)} / ${at(cpu, 0.95)}, gpu ${at(gpu, 0.5)} / ${at(gpu, 0.95)} ms, ${cpu.length} frames`;
}

test('a frame of the game from near and far', async ({ page }) => {
  await page.addInitScript(installProbe);
  await page.goto('/?debug&seed=42&phase=established&nest=ready&difficulty=normal&ants=100');
  await expect(page.getByTestId('view-switch')).toBeVisible({ timeout: 60_000 });
  await page.getByTestId('debug-weather-clear').click();
  await page.getByTestId('debug-time-noon').click();
  await page.getByTestId('debug-see-garden').click();
  await page.mouse.move(960, 400);
  for (const { name, wheel } of VIEWS) {
    for (let left = wheel; left > 0; left -= 100) await page.mouse.wheel(0, 100);
    await page.waitForTimeout(SETTLE_MS);
    process.stdout.write(`${name} (median / p95): ${await measure(page)}\n`);
  }
  await page.screenshot({ path: 'perf-results/game-view.png' });
});

/** Away hours that let the scouts explore the forest out to about 3 m from the nest (M7-03b). */
const AWAY = ['debug-away-jump-480', 'debug-away-jump-480'] as const;
const AWAY_MS = 5_000;

test('a frame over the explored forest, its bushes and young trees drawn', async ({ page }) => {
  await page.addInitScript(installProbe);
  await page.goto('/?debug&seed=42&phase=established&nest=ready&difficulty=normal&ants=300');
  await expect(page.getByTestId('view-switch')).toBeVisible({ timeout: 60_000 });
  for (const jump of AWAY) {
    await page.getByTestId(jump).evaluate((button: HTMLElement) => button.click());
    await page.waitForTimeout(AWAY_MS);
  }
  for (const id of ['debug-weather-clear', 'debug-time-noon', 'debug-see-garden']) {
    await page.getByTestId(id).evaluate((button: HTMLElement) => button.click());
  }
  await page.keyboard.press('Escape');
  await page.mouse.move(960, 400);
  for (const { name, wheel } of EXPLORED_VIEWS) {
    // Out beyond the 2 m forest, over the plants there.
    if (wheel < 0) await page.keyboard.press('KeyD', { delay: 350 });
    for (let left = Math.abs(wheel); left > 0; left -= 100) {
      await page.mouse.wheel(0, 100 * Math.sign(wheel));
    }
    await page.waitForTimeout(SETTLE_MS);
    process.stdout.write(`explored, ${name} (median / p95): ${await measure(page)}\n`);
    await page.screenshot({ path: `perf-results/explored-${wheel}.png` });
  }
});
