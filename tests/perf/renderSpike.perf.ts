import { mkdirSync, writeFileSync } from 'node:fs';
import type { SpikeBench } from '@app/spike/SpikeSession';
import type { SpikeStatsViewModel } from '@app/spike/SpikeStatsPresenter';
import { expect, type Page, test } from '@playwright/test';

/**
 * Garden and nest measurement (M0-07 ADR-0014, M0-08 ADR-0015, after ADR-0007). Runs
 * `/?spike=garden` at 1080p in headless Chrome on the real GPU. Results go to the console and
 * to perf-results/ (gitignored). Each view is measured at full load: in the garden view all
 * ants are outside (`outside=100`), in the slice view all inside (`outside=0`).
 *
 * 1. Frame timings of every variant with the CPU throttled 4× (a weaker laptop's CPU). The
 *    garden camera turns slowly (`orbit`), so the grass is re-packed every frame.
 * 2. GPU cost by saturation: the scene is drawn `repeat` times per frame until the frame rate
 *    breaks; frame time / repeat is the cost of one scene draw. Includes the grass density
 *    series (off / low / medium / high). The GPU timestamps alone are not reliable here: on a
 *    lightly loaded GPU they overstate the cost several times.
 * 3. WebGPU and WebGL 2 render the same still image in both views: ≤ 1% of the pixels differ
 *    beyond one-pixel edge shifts (the raw per-pixel share is reported too).
 * 4. The model (M0-08): NPC tick of 300 wandering ants, distance fields on both graphs, and
 *    worker meshing of dug chunks, with screenshots of the dug slice.
 *
 * Run: `pnpm test:perf` (needs Google Chrome installed).
 */

/** Not test-results/: Playwright empties that folder on every e2e run. */
const OUT_DIR = 'perf-results';
const CPU_THROTTLE = 4;
const WARM_UP_MS = 3_000;
const MEASURE_MS = 8_000;
const SATURATION_REPEAT = 64;
/**
 * How much slower the target laptop (4–5 years old, integrated graphics) is assumed to run
 * a short main-thread task than this measuring machine (Apple M5 Pro): single-thread
 * benchmarks put it at roughly 2.5×; 3 leaves a margin. The real gate is M11-04 (ADR-0015).
 */
const TARGET_SLOWDOWN = 3;
/** Digs along a new tunnel for the meshing measurement: voxel columns of the cut face. */
const DIG_PATH: readonly (readonly [number, number])[] = [
  ...Array.from({ length: 14 }, (_, i) => [44 - 2 * i, 81] as const),
  ...Array.from({ length: 10 }, (_, i) => [18, 79 - 2 * i] as const),
];

type Backend = 'webgpu' | 'webgl2';
type Grass = 'off' | 'low' | 'medium' | 'high';

interface Variant {
  readonly ants: number;
  readonly backend: Backend;
  readonly grass: Grass;
  readonly view?: 'garden' | 'slice';
  readonly camera?: 'overview' | 'close';
  readonly orbit?: boolean;
  readonly repeat?: number;
}

const VARIANTS: readonly Variant[] = [
  { ants: 300, backend: 'webgpu', grass: 'medium', orbit: true },
  { ants: 300, backend: 'webgl2', grass: 'medium', orbit: true },
  { ants: 1_000, backend: 'webgpu', grass: 'medium', orbit: true },
  { ants: 1_000, backend: 'webgl2', grass: 'medium', orbit: true },
  { ants: 300, backend: 'webgpu', grass: 'high', orbit: true },
  { ants: 300, backend: 'webgl2', grass: 'high', orbit: true },
  { ants: 300, backend: 'webgpu', grass: 'medium', camera: 'close', orbit: true },
  { ants: 300, backend: 'webgpu', grass: 'medium', view: 'slice' },
  { ants: 300, backend: 'webgl2', grass: 'medium', view: 'slice' },
];

interface Row extends Variant {
  readonly stats: SpikeStatsViewModel;
  readonly throttle: number;
}

declare global {
  interface Window {
    __hvSpike?: {
      ready(): boolean;
      stats(): SpikeStatsViewModel;
      reset(): void;
      digAt(x: number, y: number, fill?: boolean): void;
      bench(): SpikeBench;
    };
  }
}

function report(text: string): void {
  process.stdout.write(`\n${text}\n`);
}

function save(name: string, data: unknown): void {
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(`${OUT_DIR}/${name}`, `${JSON.stringify(data, null, 2)}\n`);
}

function label(v: Variant): string {
  return `${v.ants}/${v.backend}/${v.view ?? 'garden'}/${v.grass}/${v.camera ?? 'overview'}`;
}

async function openSpike(page: Page, query: string, throttle: number): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await page.goto(`/?spike=garden&${query}`);
  await page.waitForFunction(() => window.__hvSpike?.ready() === true, null, { timeout: 60_000 });
}

async function measure(page: Page, variant: Variant, throttle: number): Promise<Row> {
  const query = [
    `n=${variant.ants}`,
    `backend=${variant.backend}`,
    `grass=${variant.grass}`,
    `view=${variant.view ?? 'garden'}`,
    `outside=${variant.view === 'slice' ? 0 : 100}`,
    `cam=${variant.camera ?? 'overview'}`,
    `repeat=${variant.repeat ?? 1}`,
    ...(variant.orbit ? ['orbit'] : []),
  ].join('&');
  await openSpike(page, query, throttle);
  await page.waitForTimeout(WARM_UP_MS);
  await page.evaluate(() => window.__hvSpike?.reset());
  await page.waitForTimeout(MEASURE_MS);
  const stats = await page.evaluate(() => window.__hvSpike?.stats());
  if (!stats) throw new Error('spike probe missing');
  return { ...variant, throttle, stats };
}

function timingTable(rows: readonly Row[]): string {
  const ms = (v: number) => v.toFixed(2).padStart(6);
  const lines = [
    'ants | backend | view   | grass  | camera   | CPU× | fps   | CPU p50 / p95 / p99    | tufts | draws | triangles | hitches',
  ];
  for (const r of rows) {
    const s = r.stats;
    lines.push(
      [
        String(r.ants).padStart(4),
        (s.backend ?? '?').padEnd(7),
        s.view.padEnd(6),
        r.grass.padEnd(6),
        (r.camera ?? 'overview').padEnd(8),
        `${r.throttle}×`.padStart(4),
        s.fps.toFixed(1).padStart(5),
        `${ms(s.cpuP50)} /${ms(s.cpuP95)} /${ms(s.cpuP99)}`,
        String(s.grassVisible).padStart(5),
        String(s.drawCalls).padStart(5),
        String(s.triangles).padStart(9),
        String(s.hitches).padStart(7),
      ].join(' | '),
    );
  }
  return lines.join('\n');
}

test('garden spike: frame timings of every variant', async ({ page }) => {
  const rows: Row[] = [];
  for (const variant of VARIANTS) {
    rows.push(await measure(page, variant, CPU_THROTTLE));
  }
  for (const variant of VARIANTS.slice(0, 2)) {
    rows.push(await measure(page, variant, 1));
  }
  save('garden-spike.json', rows);
  report(timingTable(rows));

  for (const row of rows) {
    expect(row.stats.status, label(row)).toBe('running');
    expect(row.stats.backend, 'the requested backend must really run').toBe(row.backend);
    expect(row.stats.hitches, `no frame gap over 50 ms after loading, ${label(row)}`).toBe(0);
  }
  for (const row of rows.filter(
    (r) =>
      r.ants === 300 &&
      r.grass === 'medium' &&
      r.view === undefined &&
      r.camera === undefined &&
      r.throttle === CPU_THROTTLE,
  )) {
    expect(row.stats.cpuP95, `CPU p95 ${label(row)}`).toBeLessThanOrEqual(6);
  }
});

test('garden spike: GPU cost of one scene draw, by saturation', async ({ page }) => {
  const runs: Variant[] = [];
  for (const backend of ['webgpu', 'webgl2'] as const) {
    for (const grass of ['off', 'low', 'medium', 'high'] as const) {
      runs.push({ ants: 300, backend, grass });
    }
    runs.push({ ants: 1_000, backend, grass: 'medium' });
    runs.push({ ants: 300, backend, grass: 'medium', view: 'slice' });
  }
  const results: (Variant & {
    fps: number;
    gpuMsPerDraw: number;
    upperBound: boolean;
    cpuP50: number;
    tufts: number;
  })[] = [];
  for (const run of runs) {
    const row = await measure(page, { ...run, repeat: SATURATION_REPEAT }, 1);
    const frameMs = 1_000 / row.stats.fps;
    results.push({
      ...run,
      fps: row.stats.fps,
      // Frame time / repeat is the GPU cost of one draw while the GPU limits the frame rate,
      // and an upper bound of it otherwise. When the GPU is saturated, Chrome's command
      // buffer flow control also blocks the JavaScript, so a high CPU time alone does not
      // prove that the CPU is the limit.
      gpuMsPerDraw: frameMs / SATURATION_REPEAT,
      upperBound: row.stats.cpuP50 >= frameMs * 0.8,
      cpuP50: row.stats.cpuP50,
      tufts: row.stats.grassVisible,
    });
  }
  save('garden-spike-saturation.json', results);
  report(
    [
      'ants | backend | view   | grass  | tufts | fps  | CPU p50 | GPU ms per scene draw',
      ...results.map((r) =>
        [
          String(r.ants).padStart(4),
          r.backend.padEnd(7),
          (r.view ?? 'garden').padEnd(6),
          r.grass.padEnd(6),
          String(r.tufts).padStart(5),
          r.fps.toFixed(1).padStart(4),
          r.cpuP50.toFixed(2).padStart(7),
          `${r.upperBound ? '≤ ' : ''}${r.gpuMsPerDraw.toFixed(2)}`,
        ].join(' | '),
      ),
    ].join('\n'),
  );
  for (const r of results.filter((x) => x.ants === 300 && x.grass === 'medium')) {
    expect(r.gpuMsPerDraw, `GPU per scene draw, ${label(r)}`).toBeLessThanOrEqual(3);
  }
});

interface ImageDiff {
  readonly total: number;
  /** Pixels that differ from the same pixel of the other image by more than 24/255. */
  readonly differing: number;
  readonly ratio: number;
  /**
   * Pixels that differ from every pixel of the other image's 3 × 3 neighbourhood, both ways:
   * one-pixel shifts along thin edges (grass blades, MSAA resolve) do not count, a missing
   * object or a wrong colour does.
   */
  readonly differingBeyondEdges: number;
  readonly ratioBeyondEdges: number;
}

test('garden spike: WebGPU and WebGL 2 draw the same image', async ({ page }) => {
  const diffs: Record<string, ImageDiff> = {};
  for (const view of ['garden', 'slice'] as const) {
    const shots: Buffer[] = [];
    for (const backend of ['webgpu', 'webgl2'] as const) {
      const outside = view === 'slice' ? 0 : 100;
      await openSpike(page, `backend=${backend}&view=${view}&outside=${outside}&freeze`, 1);
      await page.waitForTimeout(1_500);
      // Only the render: the panel shows the backend's name and its own numbers.
      await page.addStyleTag({ content: '[data-testid="spike-panel"] { display: none; }' });
      shots.push(await page.getByTestId('spike-canvas').screenshot());
    }
    mkdirSync(OUT_DIR, { recursive: true });
    writeFileSync(`${OUT_DIR}/garden-spike-${view}-webgpu.png`, shots[0] as Buffer);
    writeFileSync(`${OUT_DIR}/garden-spike-${view}-webgl2.png`, shots[1] as Buffer);

    const [a, b] = shots.map((shot) => `data:image/png;base64,${shot.toString('base64')}`);
    diffs[view] = await page.evaluate(
      async ([first, second]) => {
        const pixels = async (url: string) => {
          const bitmap = await createImageBitmap(await (await fetch(url)).blob());
          const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
          const context = canvas.getContext('2d');
          if (!context) throw new Error('no 2d context');
          context.drawImage(bitmap, 0, 0);
          return context.getImageData(0, 0, bitmap.width, bitmap.height).data;
        };
        const p = await pixels(first as string);
        const q = await pixels(second as string);
        const bitmap = await createImageBitmap(await (await fetch(first as string)).blob());
        const width = bitmap.width;
        const height = bitmap.height;
        const delta = (x: Uint8ClampedArray, i: number, y: Uint8ClampedArray, j: number) =>
          Math.max(
            Math.abs((x[i] ?? 0) - (y[j] ?? 0)),
            Math.abs((x[i + 1] ?? 0) - (y[j + 1] ?? 0)),
            Math.abs((x[i + 2] ?? 0) - (y[j + 2] ?? 0)),
          );
        const nearMatch = (x: Uint8ClampedArray, y: Uint8ClampedArray, px: number, py: number) => {
          const i = (py * width + px) * 4;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const nx = px + dx;
              const ny = py + dy;
              if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
              if (delta(x, i, y, (ny * width + nx) * 4) <= 24) return true;
            }
          }
          return false;
        };
        let differing = 0;
        let differingBeyondEdges = 0;
        for (let py = 0; py < height; py++) {
          for (let px = 0; px < width; px++) {
            const i = (py * width + px) * 4;
            if (delta(p, i, q, i) <= 24) continue;
            differing++;
            if (!nearMatch(p, q, px, py) || !nearMatch(q, p, px, py)) differingBeyondEdges++;
          }
        }
        const total = width * height;
        return {
          total,
          differing,
          ratio: differing / total,
          differingBeyondEdges,
          ratioBeyondEdges: differingBeyondEdges / total,
        };
      },
      [a, b],
    );
  }
  save('garden-spike-diff.json', diffs);
  for (const [view, diff] of Object.entries(diffs)) {
    report(
      `WebGPU vs WebGL 2, ${view}: ${(diff.ratio * 100).toFixed(3)}% of pixels differ by more than 24/255, ${(diff.ratioBeyondEdges * 100).toFixed(3)}% beyond one-pixel edge shifts`,
    );
    expect(diff.ratioBeyondEdges, view).toBeLessThanOrEqual(0.01);
  }
});

test('nest spike: NPC tick, distance fields and meshing (M0-08)', async ({ page }) => {
  // No CPU throttling here: Chrome's throttle pauses the thread in slices, so short tasks
  // (a tick, a field) run at full speed and only their p99 grows (ADR-0015). Instead the
  // 1× figures are held to the budget divided by TARGET_SLOWDOWN.
  await openSpike(page, 'n=300&backend=webgpu&view=slice&outside=50', 1);
  await page.waitForTimeout(WARM_UP_MS);
  await page.evaluate(() => window.__hvSpike?.reset());
  // Dig a new tunnel step by step, as a player would, while the ants walk.
  for (const [x, y] of DIG_PATH) {
    await page.evaluate(([vx, vy]) => window.__hvSpike?.digAt(vx, vy), [x, y] as const);
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(MEASURE_MS);
  const bench = await page.evaluate(() => window.__hvSpike?.bench());
  const stats = await page.evaluate(() => window.__hvSpike?.stats());
  if (!bench || !stats) throw new Error('spike probe missing');
  save('nest-spike.json', { bench, stats });
  report(
    [
      `NPC tick (300 ants): mean ${bench.npcTickMs.mean.toFixed(3)} ms, p99 ${bench.npcTickMs.p99.toFixed(3)} ms over ${bench.npcTickMs.ticks} ticks`,
      `distance field: nest ${bench.fieldNestMs.mean.toFixed(3)} ms (max ${bench.fieldNestMs.max.toFixed(3)}, ${bench.fieldNestMs.cells} cells), surface ${bench.fieldSurfaceMs.mean.toFixed(3)} ms (max ${bench.fieldSurfaceMs.max.toFixed(3)}, ${bench.fieldSurfaceMs.cells} cells)`,
      `meshing after digging: ${bench.meshChunkMs.mean.toFixed(3)} ms per chunk (max ${bench.meshChunkMs.max.toFixed(3)}, ${bench.meshChunkMs.chunks} chunks)`,
      `frame CPU p95 ${stats.cpuP95.toFixed(2)} ms, ${stats.antsOutside} ants out / ${stats.antsInside} in, ${stats.hitches} hitches`,
    ].join('\n'),
  );
  await page.addStyleTag({ content: '[data-testid="spike-panel"] { display: none; }' });
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(
    `${OUT_DIR}/nest-spike-dug.png`,
    await page.getByTestId('spike-canvas').screenshot(),
  );

  const budget = (ms: number) => ms / TARGET_SLOWDOWN;
  expect(stats.hitches, 'no frame gap over 50 ms while digging').toBe(0);
  expect(bench.npcTickMs.mean, 'NPC tick mean, 300 ants').toBeLessThanOrEqual(budget(2));
  expect(bench.npcTickMs.p99, 'NPC tick p99, 300 ants').toBeLessThanOrEqual(budget(4));
  expect(bench.fieldNestMs.mean, 'one distance field in the nest').toBeLessThanOrEqual(budget(1));
  expect(bench.fieldSurfaceMs.mean, 'one distance field on the surface').toBeLessThanOrEqual(
    budget(1),
  );
  // Meshing runs in the worker, off the frame: held to the budget itself.
  expect(bench.meshChunkMs.mean, 'meshing one chunk in the worker').toBeLessThanOrEqual(1.5);
});
