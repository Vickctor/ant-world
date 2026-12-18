import { mkdirSync, writeFileSync } from 'node:fs';
import type { SpikeBench } from '@app/spike/SpikeSession';
import type { SpikeStatsViewModel } from '@app/spike/SpikeStatsPresenter';
import { expect, type Page, test } from '@playwright/test';

/**
 * The big forest (M7-01): the measurement scene at 50, 100 and 200 cm, the larger two with
 * the forest stand-ins round the old patch. Runs headless Chrome on the real GPU, like
 * renderSpike.perf.ts; results to the console and perf-results/forest-*.json.
 *
 * 1. Frame timings, CPU throttled 4× (a weaker laptop's CPU), the camera turning.
 * 2. GPU cost of one scene draw by saturation (frame time / repeat), overview and close.
 * 3. The model and the save: NPC tick with the ants spread over the whole ground, a distance
 *    field on the surface graph, the saved grids that grow with the ground, the JS heap.
 *
 * Run: `pnpm test:perf tests/perf/forestSize.perf.ts`.
 */

const OUT_DIR = 'perf-results';
const CPU_THROTTLE = 4;
const WARM_UP_MS = 3_000;
const MEASURE_MS = 8_000;
const SATURATION_REPEAT = 32;
const SIZES = [50, 100, 200] as const;
const BACKENDS = ['webgpu', 'webgl2'] as const;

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

async function run(page: Page, query: string, throttle: number): Promise<SpikeStatsViewModel> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await page.goto(`/?spike=garden&${query}`);
  await page.waitForFunction(() => window.__hvSpike?.ready() === true, null, { timeout: 120_000 });
  await page.waitForTimeout(WARM_UP_MS);
  await page.evaluate(() => window.__hvSpike?.reset());
  await page.waitForTimeout(MEASURE_MS);
  const stats = await page.evaluate(() => window.__hvSpike?.stats());
  if (!stats) throw new Error('spike probe missing');
  return stats;
}

test('forest: frame timings by ground size, CPU 4× slower', async ({ page }) => {
  const rows = [];
  for (const size of SIZES) {
    for (const backend of BACKENDS) {
      const stats = await run(
        page,
        `n=300&size=${size}&backend=${backend}&outside=100&orbit`,
        CPU_THROTTLE,
      );
      rows.push({ size, backend, stats });
    }
  }
  save('forest-timings.json', rows);
  report(
    [
      'size | backend | fps   | CPU p50 / p95 / p99      | draws | triangles | hitches',
      ...rows.map(({ size, backend, stats: s }) =>
        [
          `${size} cm`.padStart(6),
          backend.padEnd(7),
          s.fps.toFixed(1).padStart(5),
          `${s.cpuP50.toFixed(2)} / ${s.cpuP95.toFixed(2)} / ${s.cpuP99.toFixed(2)}`.padEnd(24),
          String(s.drawCalls).padStart(5),
          String(s.triangles).padStart(9),
          String(s.hitches).padStart(7),
        ].join(' | '),
      ),
    ].join('\n'),
  );
  for (const { size, backend, stats } of rows) {
    expect(stats.backend, `${size} cm ${backend}`).toBe(backend);
  }
});

test('forest: GPU cost of one scene draw by ground size', async ({ page }) => {
  const rows = [];
  for (const size of SIZES) {
    for (const backend of BACKENDS) {
      for (const cam of ['overview', 'close'] as const) {
        const stats = await run(
          page,
          `n=300&size=${size}&backend=${backend}&outside=100&cam=${cam}&repeat=${SATURATION_REPEAT}`,
          1,
        );
        const frameMs = 1_000 / stats.fps;
        rows.push({
          size,
          backend,
          cam,
          fps: stats.fps,
          gpuMsPerDraw: frameMs / SATURATION_REPEAT,
          upperBound: stats.cpuP50 >= frameMs * 0.8,
          triangles: stats.triangles,
        });
      }
    }
  }
  save('forest-saturation.json', rows);
  report(
    [
      'size | backend | camera   | fps  | triangles | GPU ms per scene draw',
      ...rows.map((r) =>
        [
          `${r.size} cm`.padStart(6),
          r.backend.padEnd(7),
          r.cam.padEnd(8),
          r.fps.toFixed(1).padStart(4),
          String(r.triangles).padStart(9),
          `${r.upperBound ? '≤ ' : ''}${r.gpuMsPerDraw.toFixed(2)}`,
        ].join(' | '),
      ),
    ].join('\n'),
  );
});

test('forest: model, save and memory by ground size', async ({ page }) => {
  const rows = [];
  for (const size of SIZES) {
    const stats = await run(page, `n=300&size=${size}&backend=webgpu&outside=100`, 1);
    const bench = await page.evaluate(() => window.__hvSpike?.bench());
    if (!bench) throw new Error('spike probe missing');
    rows.push({ size, bench, cpuP95: stats.cpuP95 });
  }
  save('forest-model.json', rows);
  report(
    [
      'size | NPC tick mean / p99 | surface field mean / max (cells) | sight + moisture saved | heap',
      ...rows.map(({ size, bench: b }) =>
        [
          `${size} cm`.padStart(6),
          `${b.npcTickMs.mean.toFixed(3)} / ${b.npcTickMs.p99.toFixed(3)} ms`.padEnd(19),
          `${b.fieldSurfaceMs.mean.toFixed(2)} / ${b.fieldSurfaceMs.max.toFixed(2)} ms (${b.fieldSurfaceMs.cells})`.padEnd(
            32,
          ),
          `${(b.saveGrids.sightBytes / 1024).toFixed(0)} + ${(b.saveGrids.moistureBytes / 1024).toFixed(0)} KB`.padEnd(
            22,
          ),
          b.heapMb === null ? '?' : `${b.heapMb} MB`,
        ].join(' | '),
      ),
    ].join('\n'),
  );
});
