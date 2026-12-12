import { mkdirSync, writeFileSync } from 'node:fs';
import type { SpikeStatsViewModel } from '@app/spike/SpikeStatsPresenter';
import { expect, type Page, test } from '@playwright/test';

/**
 * M0-05 render measurement (ADR-0007). Runs `/?spike=crowd` at 1080p in headless Chrome on
 * the real GPU. Results go to the console and to perf-results/ (gitignored).
 *
 * 1. Frame timings of every variant with the CPU throttled 4× (a weaker laptop's CPU).
 * 2. GPU cost by saturation: the scene is drawn `repeat` times per frame until the frame rate
 *    breaks; frame time / repeat is the cost of one scene draw. The GPU timestamps alone are
 *    not reliable here: on a lightly loaded GPU they overstate the cost several times.
 * 3. WebGPU and WebGL 2 render the same still image (≤ 1% of pixels differ).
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

interface Variant {
  readonly ants: number;
  readonly backend: Backend;
  readonly host: 'plain' | 'r3f';
  readonly soil: number;
  readonly repeat?: number;
}

const VARIANTS: readonly Variant[] = [
  { ants: 300, backend: 'webgpu', host: 'plain', soil: 1_750 },
  { ants: 300, backend: 'webgl2', host: 'plain', soil: 1_750 },
  { ants: 300, backend: 'webgpu', host: 'r3f', soil: 1_750 },
  { ants: 300, backend: 'webgl2', host: 'r3f', soil: 1_750 },
  { ants: 1_000, backend: 'webgpu', host: 'plain', soil: 1_750 },
  { ants: 1_000, backend: 'webgl2', host: 'plain', soil: 1_750 },
  { ants: 300, backend: 'webgpu', host: 'plain', soil: 5_000 },
  { ants: 300, backend: 'webgl2', host: 'plain', soil: 5_000 },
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

async function openSpike(page: Page, query: string, throttle: number): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await page.goto(`/?spike=crowd&${query}`);
  await page.waitForFunction(() => window.__hvSpike?.ready() === true, null, { timeout: 60_000 });
}

async function measure(page: Page, variant: Variant, throttle: number): Promise<Row> {
  const query = [
    `n=${variant.ants}`,
    `backend=${variant.backend}`,
    `host=${variant.host}`,
    `soil=${variant.soil}`,
    `repeat=${variant.repeat ?? 1}`,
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
    'ants | backend | host  | soil/chunk | CPU× | fps  | CPU p50 / p95 / p99    | GPU timestamp p50 / p95 | draws | triangles | hitches',
  ];
  for (const r of rows) {
    const s = r.stats;
    lines.push(
      [
        String(r.ants).padStart(4),
        (s.backend ?? '?').padEnd(7),
        r.host.padEnd(5),
        String(r.soil).padStart(10),
        `${r.throttle}×`.padStart(4),
        s.fps.toFixed(1).padStart(4),
        `${ms(s.cpuP50)} /${ms(s.cpuP95)} /${ms(s.cpuP99)}`,
        s.gpuSamples > 0 ? `${ms(s.gpuP50)} /${ms(s.gpuP95)}        ` : '(no timestamps)        ',
        String(s.drawCalls).padStart(5),
        String(s.triangles).padStart(9),
        String(s.hitches).padStart(7),
      ].join(' | '),
    );
  }
  return lines.join('\n');
}

test('render spike: frame timings of every variant', async ({ page }) => {
  const rows: Row[] = [];
  for (const variant of VARIANTS) {
    rows.push(await measure(page, variant, CPU_THROTTLE));
  }
  for (const variant of VARIANTS.slice(0, 2)) {
    rows.push(await measure(page, variant, 1));
  }
  save('render-spike.json', rows);
  report(timingTable(rows));

  for (const row of rows) {
    expect(row.stats.status, `${row.backend}/${row.host}`).toBe('running');
    expect(row.stats.backend, 'the requested backend must really run').toBe(row.backend);
    expect(row.stats.hitches, 'no frame gap over 50 ms after loading').toBe(0);
  }
  for (const row of rows.filter(
    (r) => r.ants === 300 && r.soil === 1_750 && r.throttle === CPU_THROTTLE,
  )) {
    expect(row.stats.cpuP95, `CPU p95 ${row.backend}/${row.host}`).toBeLessThanOrEqual(6);
  }
});

test('render spike: GPU cost of one scene draw, by saturation', async ({ page }) => {
  const results: {
    ants: number;
    backend: Backend;
    repeat: number;
    fps: number;
    gpuMsPerDraw: number;
    cpuP50: number;
  }[] = [];
  for (const ants of [300, 1_000]) {
    for (const backend of ['webgpu', 'webgl2'] as const) {
      const row = await measure(
        page,
        { ants, backend, host: 'plain', soil: 1_750, repeat: SATURATION_REPEAT },
        1,
      );
      const frameMs = 1_000 / row.stats.fps;
      results.push({
        ants,
        backend,
        repeat: SATURATION_REPEAT,
        fps: row.stats.fps,
        // Only meaningful while the GPU, not the CPU, limits the frame rate.
        gpuMsPerDraw: row.stats.cpuP50 < frameMs * 0.8 ? frameMs / SATURATION_REPEAT : Number.NaN,
        cpuP50: row.stats.cpuP50,
      });
    }
  }
  save('render-spike-saturation.json', results);
  report(
    [
      'ants | backend | repeat | fps  | CPU p50 | GPU ms per scene draw',
      ...results.map((r) =>
        [
          String(r.ants).padStart(4),
          r.backend.padEnd(7),
          String(r.repeat).padStart(6),
          r.fps.toFixed(1).padStart(4),
          r.cpuP50.toFixed(2).padStart(7),
          Number.isNaN(r.gpuMsPerDraw) ? 'CPU-bound, no estimate' : r.gpuMsPerDraw.toFixed(2),
        ].join(' | '),
      ),
    ].join('\n'),
  );
  for (const r of results.filter((x) => x.ants === 300)) {
    expect(r.gpuMsPerDraw, `GPU per scene draw, ${r.backend}`).toBeLessThanOrEqual(2);
  }
});

test('render spike: WebGPU and WebGL 2 draw the same image', async ({ page }) => {
  const shots: Buffer[] = [];
  for (const backend of ['webgpu', 'webgl2'] as const) {
    await openSpike(page, `backend=${backend}&freeze`, 1);
    await page.waitForTimeout(1_500);
    shots.push(await page.getByTestId('spike-canvas').screenshot());
  }
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(`${OUT_DIR}/render-spike-webgpu.png`, shots[0] as Buffer);
  writeFileSync(`${OUT_DIR}/render-spike-webgl2.png`, shots[1] as Buffer);

  const [a, b] = shots.map((shot) => `data:image/png;base64,${shot.toString('base64')}`);
  const diff = await page.evaluate(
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
      let differing = 0;
      let total = 0;
      for (let i = 0; i < p.length; i += 4) {
        const delta = Math.max(
          Math.abs((p[i] ?? 0) - (q[i] ?? 0)),
          Math.abs((p[i + 1] ?? 0) - (q[i + 1] ?? 0)),
          Math.abs((p[i + 2] ?? 0) - (q[i + 2] ?? 0)),
        );
        if (delta > 24) differing++;
        total++;
      }
      return { differing, total, ratio: differing / total };
    },
    [a, b],
  );
  save('render-spike-diff.json', diff);
  report(
    `WebGPU vs WebGL 2: ${(diff.ratio * 100).toFixed(3)}% of pixels differ by more than 24/255`,
  );
  expect(diff.ratio).toBeLessThanOrEqual(0.01);
});
