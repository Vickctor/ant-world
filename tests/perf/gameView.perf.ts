import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

/**
 * The cost of a frame of the real game (MR-01, docs/REALISM.md): every quality tier, near and
 * far in the garden and in the nest, at 1080p in headless Chrome on the real GPU.
 *
 * - Frame: the time between two frames with the frame rate let loose (no 60 Hz limit), and
 *   the time spent in the frame's own callbacks (CPU).
 * - GPU: by saturation (ADR-0014). The page draws each frame `repeat` times: the frame's time
 *   over `repeat` is the cost of one drawing. Where the CPU's own work takes most of the frame,
 *   it is only an upper bound (≤).
 * - Triangles, draw calls and texture memory: from the renderer, the shadow map's included.
 *
 * Results go to the console and to perf-results/ (gitignored).
 * Run: `pnpm test:perf gameView` (needs Google Chrome installed); `-g medium` measures one tier.
 * `HV_VIEWS=eye` measures only the views whose name starts so.
 * `HV_LOOK=film` measures the film look (ADR-0173), into files of its own.
 * `HV_CPU=4` slows the processor to a weak laptop's (M11-04), into files of its own.
 * Never two at once: they would share the GPU. `HV_BACKEND=webgl2` measures the fallback.
 */
const OUT_DIR = 'perf-results';
const TIERS = ['low', 'light', 'medium', 'high'] as const;
const BACKEND = process.env.HV_BACKEND === 'webgl2' ? 'webgl2' : 'webgpu';
/** `HV_ANTS=1000` measures the biggest colony (M8-05). */
const ANTS = Number(process.env.HV_ANTS ?? 300);
/** The look measured, and the start of its files' names. */
const LOOK =
  process.env.HV_LOOK === 'film'
    ? { query: '&look=film', prefix: 'film-' }
    : { query: '', prefix: '' };
/** How many times slower the processor is made. */
const SLOWED = Number(process.env.HV_CPU ?? 1);
const PREFIX = `${LOOK.prefix}${SLOWED > 1 ? `cpu${SLOWED}-` : ''}`;
const SETTLE_MS = 1_200;
const MEASURE_MS = 1_500;
/** The camera's way between the garden and the nest. */
const SWITCH_MS = 1_200;
const SATURATION_REPEAT = 12;
/** The CPU's share of a frame from which the frame's time says little of the GPU. */
const CPU_BOUND = 0.8;

/** The wheel's way from one view to the next; the nest is behind the view switch. */
const ALL_VIEWS = [
  { name: 'clearing', wheel: 0 },
  { name: 'close', wheel: -1_600 },
  { name: '2 m forest', wheel: 3_100 },
  { name: 'whole forest', wheel: 6_000 },
  { name: 'nest', wheel: 0 },
  /** The hairy ants fill the picture (MR-03). */
  { name: 'nest close', wheel: -4_000 },
  /** From an ant's eye (M9-01). */
  { name: 'eye tunnel', wheel: 0, eye: 'tunnel' },
  { name: 'eye clearing', wheel: 0, eye: 'clearing' },
  { name: 'eye grass', wheel: 0, eye: 'grass' },
  { name: 'eye stalk', wheel: 0, eye: 'stalk' },
] as const;
const VIEWS = ALL_VIEWS.filter(({ name }) => name.startsWith(process.env.HV_VIEWS ?? ''));

interface FrameProbe {
  cpu: number[];
  interval: number[];
}
declare global {
  interface Window {
    __hvFrames?: FrameProbe;
  }
}

interface Reading {
  readonly intervalP50: number;
  readonly intervalP95: number;
  readonly cpuP50: number;
  readonly cpuP95: number;
  readonly triangles: number;
  readonly drawCalls: number;
  readonly textureMb: number;
}

/** Times every animation frame's callbacks, and the time between the frames. */
function installProbe(): void {
  const probe: FrameProbe = { cpu: [], interval: [] };
  window.__hvFrames = probe;
  let frame = -1;
  let spent = 0;
  const request = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (callback) =>
    request((now) => {
      if (now !== frame) {
        if (frame >= 0) {
          probe.cpu.push(spent);
          probe.interval.push(now - frame);
        }
        frame = now;
        spent = 0;
      }
      const from = performance.now();
      callback(now);
      spent += performance.now() - from;
    });
}

const at = (values: readonly number[], share: number): number =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length * share)] ?? Number.NaN;

/** The renderer's own numbers, from the game's debug panel. */
async function counts(page: Page) {
  return page.evaluate(() => {
    const value = (id: string) =>
      Number(document.querySelector<HTMLElement>(`[data-testid=debug-${id}]`)?.dataset.value);
    return {
      triangles: value('triangles'),
      drawCalls: value('draw-calls'),
      textureMb: value('textures'),
    };
  });
}

async function measure(page: Page): Promise<Reading> {
  await page.waitForTimeout(SETTLE_MS);
  await page.evaluate(() => {
    if (window.__hvFrames) Object.assign(window.__hvFrames, { cpu: [], interval: [] });
  });
  await page.waitForTimeout(MEASURE_MS);
  const { cpu, interval } = (await page.evaluate(() => window.__hvFrames)) ?? {
    cpu: [],
    interval: [],
  };
  expect(cpu.length).toBeGreaterThan(3);
  return {
    intervalP50: at(interval, 0.5),
    intervalP95: at(interval, 0.95),
    cpuP50: at(cpu, 0.5),
    cpuP95: at(cpu, 0.95),
    ...(await counts(page)),
  };
}

const click = (page: Page, testId: string) =>
  page.getByTestId(testId).evaluate((button: HTMLElement) => button.click());

async function wheel(page: Page, by: number): Promise<void> {
  for (let left = Math.abs(by); left > 0; left -= 100) {
    await page.mouse.wheel(0, 100 * Math.sign(by));
  }
}

async function openGame(page: Page, tier: string, query: string): Promise<void> {
  await page.addInitScript(installProbe);
  await page.addInitScript(
    (quality) =>
      localStorage.setItem(
        'hangyavilag.settings',
        JSON.stringify({ quality, qualityFrom: 'player', sparing: false }),
      ),
    tier,
  );
  await page.goto(
    `/?debug&seed=42&phase=established&nest=ready&difficulty=normal&backend=${BACKEND}&${query}${LOOK.query}`,
  );
  await expect(page.getByTestId('view-switch')).toBeVisible({ timeout: 60_000 });
  for (const id of ['debug-weather-clear', 'debug-time-noon', 'debug-see-garden']) {
    await click(page, id);
  }
  await page.mouse.move(960, 400);
  if (SLOWED > 1) {
    const devtools = await page.context().newCDPSession(page);
    await devtools.send('Emulation.setCPUThrottlingRate', { rate: SLOWED });
  }
}

type Row = { readonly tier: string; readonly view: string; readonly gpu: string } & Reading;

/** The GPU's cost of one drawing, from a saturated reading; `≤` where the CPU held it up. */
function gpuCost(saturated: Reading): string {
  const { intervalP50, cpuP50 } = saturated;
  const bound = cpuP50 >= intervalP50 * CPU_BOUND ? '≤ ' : '';
  return `${bound}${(intervalP50 / SATURATION_REPEAT).toFixed(2)}`;
}

function report(name: string, rows: readonly Row[]): void {
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(
    `${OUT_DIR}/${PREFIX}${name}-${BACKEND}.json`,
    `${JSON.stringify(rows, null, 2)}\n`,
  );
  const lines = rows.map((r) =>
    [
      r.tier,
      r.view,
      `${r.intervalP50.toFixed(1)} / ${r.intervalP95.toFixed(1)}`,
      `${r.cpuP50.toFixed(1)} / ${r.cpuP95.toFixed(1)}`,
      r.gpu,
      `${(r.triangles / 1e6).toFixed(2)} M`,
      String(Math.round(r.drawCalls)),
      r.textureMb.toFixed(0),
    ].join(' | '),
  );
  const head = 'tier | view | frame p50 / p95 | CPU p50 / p95 | GPU ms | triangles | draws | MB';
  process.stdout.write(`\n${PREFIX}${name} (${BACKEND})\n${[head, ...lines].join('\n')}\n`);
}

for (const tier of TIERS) {
  test(`the game, ${tier}`, async ({ browser }) => {
    const readings: Reading[][] = [];
    for (const repeat of [1, SATURATION_REPEAT]) {
      const page = await browser.newPage();
      await openGame(page, tier, `ants=${ANTS}&repeat=${repeat}`);
      const views: Reading[] = [];
      for (const view of VIEWS) {
        if ('eye' in view) {
          await click(page, `debug-eye-${view.eye}`);
          await page.waitForTimeout(SWITCH_MS);
        } else if (view.name === 'nest') await click(page, 'view-to-slice');
        else await wheel(page, view.wheel);
        views.push(await measure(page));
        if (repeat === 1) {
          await page.screenshot({
            path: `${OUT_DIR}/${PREFIX}${tier}-${view.name.replaceAll(' ', '-')}.png`,
          });
        }
      }
      readings.push(views);
      await page.close();
    }
    report(
      `game-${tier}`,
      VIEWS.map(({ name }, i) => ({
        tier,
        view: name,
        ...(readings[0]?.[i] as Reading),
        gpu: gpuCost(readings[1]?.[i] as Reading),
      })),
    );
  });
}

/** Away hours that let the scouts explore the forest out to about 3 m from the nest (M7-03b). */
const AWAY = ['debug-away-jump-480', 'debug-away-jump-480'] as const;
const AWAY_MS = 5_000;

test('the explored forest, its bushes and young trees drawn', async ({ page }) => {
  await openGame(page, 'medium', 'ants=300');
  for (const jump of AWAY) {
    await click(page, jump);
    await page.waitForTimeout(AWAY_MS);
  }
  await click(page, 'debug-see-garden');
  await page.keyboard.press('Escape');
  const rows: Row[] = [];
  await wheel(page, 6_000);
  rows.push({ tier: 'medium', view: 'explored, whole', gpu: '–', ...(await measure(page)) });
  // Out beyond the 2 m forest, over the plants there.
  await page.keyboard.press('KeyD', { delay: 350 });
  await wheel(page, -2_800);
  rows.push({ tier: 'medium', view: 'explored, close', gpu: '–', ...(await measure(page)) });
  await page.screenshot({ path: `${OUT_DIR}/${PREFIX}explored-close.png` });
  report('explored', rows);
});
