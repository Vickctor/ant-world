import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { SOIL_MATERIALS } from '@content/soil/soilMaterials';
import { SeededRng } from '@domain/core/SeededRng';
import { buildNestGrid } from '@domain/soil/NestBlueprint';
import { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import { SaveDatabase } from '@infrastructure/persistence/SaveDatabase';
import { checksumOf } from '@infrastructure/persistence/saveChecksum';
import { decodeSaveFile, encodeSaveFile } from '@infrastructure/persistence/saveFile';

/** Medians of the measured runs, in milliseconds, and the sizes. */
export interface SaveBenchResult {
  readonly runs: number;
  /** About as many bytes as IndexedDB keeps. */
  readonly rawBytes: number;
  /** The gzip-compressed export file. */
  readonly fileBytes: number;
  readonly snapshotMs: number;
  readonly checksumMs: number;
  readonly writeMs: number;
  readonly readMs: number;
  readonly fileWriteMs: number;
  readonly fileReadMs: number;
}

const BENCH_DATABASE = 'hangyavilag-save-bench';

/**
 * The save measurement (M0-11): a save of the size the full game will have around M2-04
 * (the real nest slice, a fine height field, moisture and mould fields, 300 ants, items,
 * marks and a journal), written and read through the same layers as the game's save, in a
 * database of its own that is deleted afterwards.
 */
// biome-ignore lint/complexity/noExcessiveLinesPerFunction: legacy (M2-02b, ADR-0033): split it when you next change it
export async function runSaveBench(runs = 7): Promise<SaveBenchResult> {
  const payload = benchPayload();
  const database = new SaveDatabase(BENCH_DATABASE, 3);
  const samples = {
    snapshotMs: [] as number[],
    checksumMs: [] as number[],
    writeMs: [] as number[],
    readMs: [] as number[],
    fileWriteMs: [] as number[],
    fileReadMs: [] as number[],
  };
  let rawBytes = 0;
  let fileBytes = 0;
  try {
    for (let run = 0; run < runs; run++) {
      let started = performance.now();
      const copy = structuredClone(payload);
      samples.snapshotMs.push(performance.now() - started);

      started = performance.now();
      const { checksum, bytes } = checksumOf(copy);
      samples.checksumMs.push(performance.now() - started);
      rawBytes = bytes;

      const record = { format: 'hangyavilag-save', schemaVersion: 0, checksum, game: copy };
      started = performance.now();
      await database.write(record);
      samples.writeMs.push(performance.now() - started);

      started = performance.now();
      const [latest] = await database.readAll();
      const stored = latest?.save as typeof record | undefined;
      if (!stored || checksumOf(stored.game).checksum !== checksum) {
        throw new Error('The stored copy does not match');
      }
      samples.readMs.push(performance.now() - started);

      started = performance.now();
      const file = await encodeSaveFile(record);
      samples.fileWriteMs.push(performance.now() - started);
      fileBytes = file.byteLength;

      started = performance.now();
      await decodeSaveFile(file);
      samples.fileReadMs.push(performance.now() - started);
    }
  } finally {
    await database.destroy();
  }
  return {
    runs,
    rawBytes,
    fileBytes,
    snapshotMs: median(samples.snapshotMs),
    checksumMs: median(samples.checksumMs),
    writeMs: median(samples.writeMs),
    readMs: median(samples.readMs),
    fileWriteMs: median(samples.fileWriteMs),
    fileReadMs: median(samples.fileReadMs),
  };
}

/** Plain data shaped like the full save (docs/ARCHITECTURE.md "Mentés"), with made-up values. */
function benchPayload(): unknown {
  const rng = new SeededRng(11);
  const grid = buildNestGrid(NEST_SLICE, new SoilMaterialTable(SOIL_MATERIALS));
  const floats = (count: number, scale: number) =>
    Float32Array.from({ length: count }, () => rng.float() * scale);
  const ants = Array.from({ length: 300 }, (_, i) => ({
    id: i + 1,
    name: `ant-${i + 1}`,
    caste: 'worker',
    bornBioMs: rng.float() * 1e9,
    region: rng.chance(0.4) ? 'surface' : 'nest',
    cell: rng.int(90_000),
    position: [rng.float() * 300, rng.float() * 200, rng.float() * 12],
    heading: rng.float() * Math.PI * 2,
    job: { kind: 'forage', target: rng.int(500), phase: 'moving', since: rng.float() * 1e6 },
    carrying: rng.chance(0.3) ? { item: rng.int(200), mg: rng.float() * 2 } : null,
    crop: { sugarMg: rng.float(), proteinMg: rng.float(), waterMg: rng.float() },
    fatigue: rng.float(),
    affinity: [rng.float(), rng.float(), rng.float(), rng.float(), rng.float()],
  }));
  const items = Array.from({ length: 200 }, (_, i) => ({
    id: i + 1,
    kind: 'honeydew_drop',
    position: [rng.float() * 500, rng.float() * 500],
    mg: rng.float() * 40,
    spoilage: rng.float(),
  }));
  const marks = Array.from({ length: 500 }, () => ({
    cell: rng.int(10_000),
    strength: rng.float(),
    kind: 'trail',
  }));
  const journal = Array.from({ length: 200 }, () => ({
    type: 'AntHatched',
    atBioMs: rng.float() * 1e9,
    ant: rng.int(300),
  }));
  return {
    config: { seed: 42 },
    time: { tick: 1_000_000, simMs: 2e7, bioMs: 4e8, wallMs: 1.8e12, phase: 'established' },
    colony: { ants, stores: { sugarMg: 120, proteinMg: 80, waterMg: 60 } },
    world: {
      nest: { sx: grid.sx, sy: grid.sy, sz: grid.sz, materials: grid.copyMaterials() },
      surfaceHeights: floats(201 * 201, 20),
      nestMoisture: floats(150 * 100, 1),
      surfaceMoisture: floats(100 * 100, 1),
      mould: Uint8Array.from({ length: 150 * 100 }, () => (rng.chance(0.02) ? 1 : 0)),
      items,
      marks,
    },
    journal,
  };
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}
