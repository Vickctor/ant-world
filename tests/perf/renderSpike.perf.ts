import { mkdirSync, writeFileSync } from 'node:fs';
import type { SpikeStatsViewModel } from '@app/spike/SpikeStatsPresenter';
import { expect, type Page, test } from '@playwright/test';

/**
 * M0-07 garden render measurement (ADR-0014, after ADR-0007). Runs `/?spike=garden` at 1080p
 * in headless Chrome on the real GPU. Results go to the console and to perf-results/
 * (gitignored).
 *
 * 1. Frame timings of every variant with the CPU throttled 4× (a weaker laptop's CPU). The
 *    garden camera turns slowly (`orbit`), so the grass is re-packed every frame.
 * 2. GPU cost by saturation: the scene is drawn `repeat` times per frame until the frame rate
 *    breaks; frame time / repeat is the cost of one scene draw. Includes the grass density
 *    series (off / low / medium / high). The GPU timestamps alone are not reliable here: on a
 *    lightly loaded GPU they overstate the cost several times.
 * 3. WebGPU and WebGL 2 render the same still image in both views: ≤ 1% of the pixels differ
 *    beyond one-pixel edge shifts (the raw per-pixel share is reported too).
 *
 * Run: `pnpm test:perf` (needs Google Chrome installed).
 */

/** Not test-results/: Playwright empties that folder on every e2e run. */
const OUT_DIR = 'perf-results';
const CPU_THROTTLE = 4;
const WARM_UP_MS = 3_000;
const MEASURE_MS = 8_000;
const SATURATION_REPEAT = 64;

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
      await openSpike(page, `backend=${backend}&view=${view}&freeze`, 1);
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
