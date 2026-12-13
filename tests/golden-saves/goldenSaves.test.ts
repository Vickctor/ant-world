import { readdirSync, readFileSync } from 'node:fs';
import { GameContainer } from '@app/GameContainer';
import { DIRECTIVES_BALANCE } from '@content/balance/directives';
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
  /** From schema 4 (M1-05); older saves get their wall time and no accelerator. */
  readonly worldMs?: number;
  readonly worldScaleOverride?: number | null;
  readonly rngStreams: readonly string[];
  readonly nest: {
    readonly size: readonly number[];
    readonly voxelMm: number;
    readonly airCells: number;
  };
  /** From schema 2 (M1-02); older saves have none and get the starting colony. */
  readonly colony?: {
    readonly nextAntId: number;
    readonly queen: { readonly id: number; readonly name: string; readonly chamber: number };
    /** Every ant's name, in order. */
    readonly names: readonly string[];
    /** From schema 3 (M1-04); older colonies get the starting reserve when they load. */
    readonly stores?: { readonly sugar: number; readonly protein: number };
  };
  /** From schema 4 (M1-05); older saves have none and get an empty garden. */
  readonly food?: {
    readonly lastSlot: number | null;
    readonly items: readonly {
      readonly id: number;
      readonly kind: string;
      readonly scale: number;
      readonly spoiled: boolean;
      /** From schema 5 (M1-06); older pieces are whole. */
      readonly takenMg?: number;
    }[];
  };
  /** From schema 5 (M1-06); older saves have none and their ants start idle. */
  readonly labor?: {
    readonly nextJobId: number;
    readonly jobs: readonly { id: number; kind: string; target: number; slots: number }[];
    readonly trips: unknown;
    readonly ants: readonly {
      id: number;
      task: string;
      step: string;
      job: number | null;
      item: number | null;
    }[];
  };
  /** From schema 6 (M1-07); older saves have none and get the plants' fresh colonies. */
  readonly aphids?: readonly {
    plant: number;
    count: number;
    honeydewMg: number;
    known: boolean;
    worldMs: number | null;
  }[];
  /** From schema 7 (M1-08); older saves get the even split and no marks. */
  readonly directives?: { readonly workShares: Readonly<Record<string, number>> };
  readonly marks?: {
    readonly nextId: number;
    readonly marks: readonly { id: number; kind: string; x: number; z: number; radiusMm: number }[];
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
    expect(game.time.worldMs).toBe(expected.worldMs ?? game.time.wallMs);
    expect(game.time.worldScaleOverride).toBe(expected.worldScaleOverride ?? null);
    expect(Object.keys(game.rng).sort()).toEqual(expected.rngStreams);
    const nest = game.world.nest;
    expect(nest && [nest.sx, nest.sy, nest.sz]).toEqual(expected.nest.size);
    expect(nest?.voxelMm).toBe(expected.nest.voxelMm);
    expect(nest?.materials.filter((m) => m === AIR).length).toBe(expected.nest.airCells);
    const colony = game.world.colony;
    if (expected.colony) {
      expect(colony?.nextAntId).toBe(expected.colony.nextAntId);
      expect(colony?.ants.map((ant) => ant.name)).toEqual(expected.colony.names);
      expect(colony?.ants.find((ant) => ant.caste === 'queen')).toMatchObject(
        expected.colony.queen,
      );
      expect(colony?.stores).toEqual(expected.colony.stores ?? null);
    } else {
      expect(colony).toBeNull();
    }
    const food = game.world.food;
    expect(
      food && {
        lastSlot: food.lastSlot,
        items: food.items.map(({ id, kind, scale, spoiled, takenMg }) => ({
          id,
          kind,
          scale,
          spoiled,
          takenMg,
        })),
      },
    ).toEqual(
      expected.food
        ? {
            ...expected.food,
            items: expected.food.items.map((item) => ({ ...item, takenMg: item.takenMg ?? 0 })),
          }
        : null,
    );
    const labor = game.world.labor;
    expect(
      labor && {
        nextJobId: labor.nextJobId,
        jobs: labor.jobs.map(({ id, kind, target, slots }) => ({ id, kind, target, slots })),
        trips: labor.trips,
        ants: labor.ants.map(({ id, task, step, job, item }) => ({ id, task, step, job, item })),
      },
    ).toEqual(
      expected.labor
        ? {
            ...expected.labor,
            // From schema 6 (M1-07): nobody has tended aphids in an older save.
            trips: { tendAphids: { meanMs: 0, count: 0 }, ...(expected.labor.trips as object) },
          }
        : null,
    );
    expect(game.world.aphids ?? null).toEqual(expected.aphids ?? null);
    expect(game.directives).toEqual(expected.directives ?? null);
    expect(game.world.marks).toEqual(expected.marks ?? null);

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
    // Its colony walks: the saved ants, or the starting colony for a save from before M1-02.
    expect(container.work.labor.agents.count).toBe(expected.colony?.names.length ?? 13);
    // …and it has food: the saved stores, or the starting reserve for a save from before M1-04.
    expect(container.port.query({ type: 'Needs' })?.sugar.level).toBeGreaterThan(99);
    // …and a garden: the saved food, or an empty one for a save from before M1-05.
    expect(container.port.query({ type: 'Food' })).not.toBeNull();
    // …and work: the saved trips go on, or the ants start idle for a save from before M1-06.
    const work = container.port.query({ type: 'Labor' });
    const hauling = expected.labor?.ants.filter((ant) => ant.task === 'haul').length ?? 0;
    expect(work?.haulers).toBe(hauling);
    // …and aphids: the saved colonies, or ones nobody knows of yet for a save from before M1-07.
    const aphids = container.port.query({ type: 'Aphids' });
    expect(aphids?.colonies.map((c) => c.known)).toEqual(
      expected.aphids?.map((c) => c.known) ?? [false],
    );
    const tending = expected.labor?.ants.filter((ant) => ant.task === 'tend').length ?? 0;
    expect(work?.tenders).toBe(tending);
    // …and directives: the saved split and marks, or the even split and none before M1-08.
    expect(container.port.query({ type: 'Directives' })?.shares).toEqual(
      expected.directives?.workShares ?? DIRECTIVES_BALANCE.defaultShares,
    );
    expect(container.port.query({ type: 'Marks' })?.marks).toEqual(expected.marks?.marks ?? []);
    container.dispose();
  });
});
