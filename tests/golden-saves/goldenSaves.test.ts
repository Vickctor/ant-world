import { readdirSync, readFileSync } from 'node:fs';
import { GameContainer } from '@app/GameContainer';
import { SAVE_SCHEMA_VERSION } from '@domain/sim/SaveGame';
import { AIR } from '@domain/soil/SoilMaterial';
import { SaveCodec } from '@infrastructure/persistence/SaveCodec';
import { describe, expect, it } from 'vitest';
import { FakeClock, ManualFrames } from '../support/fakePlatform';
import { MATERIALS } from '../support/soilFixtures';

/**
 * Golden saves (ADR-0018): one export file per schema version, written once with that
 * version's build and never regenerated. Every later build must still load them, through the
 * whole migration chain, with the facts below intact.
 */
interface Expected {
  readonly schemaVersion: number;
  readonly savedAt: number;
  readonly seed: number;
  readonly tick: number;
  readonly simMs: number;
  readonly bioMs: number;
  readonly phase: string;
  readonly bioScaleOverride: number | null;
  readonly rngStreams: readonly string[];
  readonly nest: {
    readonly size: readonly number[];
    readonly voxelMm: number;
    readonly airCells: number;
  };
}

const DIR = new URL('./', import.meta.url);
const files = readdirSync(DIR)
  .filter((name) => name.endsWith('.hvsave'))
  .sort();
const codec = new SaveCodec('test', MATERIALS);

describe('golden saves', () => {
  it('cover every schema version up to the current one', () => {
    const versions = files.map((name) => Number(/^v(\d+)\.hvsave$/.exec(name)?.[1]));
    expect(versions).toEqual(Array.from({ length: SAVE_SCHEMA_VERSION }, (_, i) => i + 1));
  });

  it.each(files)('%s still loads and keeps its facts', async (name) => {
    const expected: Expected = JSON.parse(
      readFileSync(new URL(name.replace('.hvsave', '.expected.json'), DIR), 'utf8'),
    );
    const decoded = await codec.fromFile(new Uint8Array(readFileSync(new URL(name, DIR))));
    const { game } = decoded;
    expect(decoded.schemaVersion).toBe(expected.schemaVersion);
    expect(decoded.savedAt).toBe(expected.savedAt);
    expect(game.config.seed).toBe(expected.seed);
    expect(game.time).toMatchObject({
      tick: expected.tick,
      simMs: expected.simMs,
      bioMs: expected.bioMs,
      phase: expected.phase,
      bioScaleOverride: expected.bioScaleOverride,
    });
    expect(Object.keys(game.rng).sort()).toEqual(expected.rngStreams);
    const nest = game.world.nest;
    expect(nest && [nest.sx, nest.sy, nest.sz]).toEqual(expected.nest.size);
    expect(nest?.voxelMm).toBe(expected.nest.voxelMm);
    expect(nest?.materials.filter((m) => m === AIR).length).toBe(expected.nest.airCells);

    // And the game starts from it and runs.
    const clock = new FakeClock();
    clock.wall = expected.savedAt + 60_000;
    const frames = new ManualFrames(clock);
    const container = new GameContainer(
      {
        seed: 1,
        phase: 'founding',
        debug: false,
        resume: { game, copy: 0, problems: [], loadMs: 0 },
      },
      { wallClock: clock, frames },
    );
    container.start();
    frames.frames(30);
    expect(container.port.query({ type: 'Time' }).tick).toBeGreaterThan(expected.tick);
    container.dispose();
  });
});
