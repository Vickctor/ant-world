import { mkdirSync, writeFileSync } from 'node:fs';
import type { SpikeBench } from '@app/spike/SpikeSession';
import type { SpikeStatsViewModel } from '@app/spike/SpikeStatsPresenter';
import { expect, type Page, test } from '@playwright/test';

/**
 * The 20 × 20 m forest (M7-02b, ADR-0090): the measurement scene at `size=2000`, the 2 m
 * forest in its middle and the rest drawn by detail level, for each region size. Like
 * forestSize.perf.ts: frame timings with the CPU 4× slower, the GPU cost of one scene draw by
 * saturation, and the model (coarse grids, regions, save). Results to the console and
 * perf-results/big-forest-*.json.
 *
 * Run: `pnpm test:perf tests/perf/bigForest.perf.ts`.
 */

const OUT_DIR = 'perf-results';
const CPU_THROTTLE = 4;
const WARM_UP_MS = 3_000;
const MEASURE_MS = 8_000;
const SATURATION_REPEAT = 64;
const REGIONS_CM = [25, 50, 100] as const;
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
  await page.goto(`/?spike=garden&size=2000&${query}`);
  await page.waitForFunction(() => window.__hvSpike?.ready() === true, null, { timeout: 120_000 });
  await page.waitForTimeout(WARM_UP_MS);
  await page.evaluate(() => window.__hvSpike?.reset());
  await page.waitForTimeout(MEASURE_MS);
  const stats = await page.evaluate(() => window.__hvSpike?.stats());
  if (!stats) throw new Error('spike probe missing');
  return stats;
}

const ms = (value: number) => value.toFixed(2);

test('big forest: frame timings by region, CPU 4× slower', async ({ page }) => {
  const rows = [];
  for (const region of REGIONS_CM) {
    for (const backend of BACKENDS) {
      const query = `n=300&region=${region}&backend=${backend}&outside=100&orbit`;
      rows.push({ region, backend, stats: await run(page, query, CPU_THROTTLE) });
    }
  }
  save('big-forest-timings.json', rows);
  report(
    [
      'region | backend | fps   | CPU p50 / p95 / p99 | draws | triangles',
      ...rows.map(({ region, backend, stats: s }) =>
        [
          `${region} cm`.padStart(6),
          backend.padEnd(7),
          s.fps.toFixed(1).padStart(5),
          `${ms(s.cpuP50)} / ${ms(s.cpuP95)} / ${ms(s.cpuP99)}`.padEnd(19),
          String(s.drawCalls).padStart(5),
          String(s.triangles).padStart(9),
        ].join(' | '),
      ),
    ].join('\n'),
  );
  for (const { backend, stats } of rows) expect(stats.backend).toBe(backend);
});

test('big forest: GPU cost of one scene draw by region', async ({ page }) => {
  const rows = [];
  for (const region of REGIONS_CM) {
    for (const backend of BACKENDS) {
      for (const cam of ['overview', 'close'] as const) {
        const query = `n=300&region=${region}&backend=${backend}&outside=100&cam=${cam}&repeat=${SATURATION_REPEAT}`;
        const stats = await run(page, query, 1);
        const frameMs = 1_000 / stats.fps;
        rows.push({
          region,
          backend,
          cam,
          gpuMsPerDraw: frameMs / SATURATION_REPEAT,
          upperBound: stats.cpuP50 >= frameMs * 0.8,
          triangles: stats.triangles / SATURATION_REPEAT,
        });
      }
    }
  }
  save('big-forest-saturation.json', rows);
  report(
    [
      'region | backend | camera   | triangles | GPU ms per scene draw',
      ...rows.map((r) =>
        [
          `${r.region} cm`.padStart(6),
          r.backend.padEnd(7),
          r.cam.padEnd(8),
          String(Math.round(r.triangles)).padStart(9),
          `${r.upperBound ? '≤ ' : ''}${ms(r.gpuMsPerDraw)}`,
        ].join(' | '),
      ),
    ].join('\n'),
  );
});

test('big forest: coarse grids, regions and save', async ({ page }) => {
  await run(page, 'n=300&backend=webgpu&outside=100', 1);
  const bench = await page.evaluate(() => window.__hvSpike?.bench());
  const big = bench?.bigForest;
  if (!bench || !big) throw new Error('spike probe missing');
  save('big-forest-model.json', bench);
  report(
    [
      `far meshes built in ${ms(bench.farBuildMs ?? 0)} ms, heap ${bench.heapMb ?? '?'} MB`,
      'coarse | cells  | build ms | whole field mean / max | 2 m goal | KB',
      ...big.coarse.map((c) =>
        [
          `${c.cellMm} mm`.padStart(6),
          String(c.cells).padStart(6),
          ms(c.buildMs).padStart(8),
          `${ms(c.fieldMs.mean)} / ${ms(c.fieldMs.max)}`.padEnd(22),
          ms(c.nearMs).padStart(8),
          c.kb.toFixed(0),
        ].join(' | '),
      ),
      'region | loaded / now / all | load + field ms | fine MB all / now | save JSON KB | packed KB',
      ...big.regions.map((r) =>
        [
          `${r.regionMm / 10} cm`.padStart(6),
          `${r.regions.loaded} / ${r.regions.now} / ${r.regions.total}`.padEnd(18),
          `${ms(r.loadMs)} + ${ms(r.fieldMs)}`.padEnd(15),
          `${r.loadedMb.toFixed(1)} / ${r.nowMb.toFixed(1)}`.padEnd(17),
          ((r.save.sightBytes + r.save.moistureBytes) / 1024).toFixed(0).padStart(12),
          r.packedKb.toFixed(0),
        ].join(' | '),
      ),
    ].join('\n'),
  );
});
