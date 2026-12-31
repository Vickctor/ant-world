import {
  CORPSE_POSE_FLOATS,
  type CorpseData,
  Corpses,
  DEATH_CAUSES,
  UNPLACED,
} from '@domain/colony/Corpses';
import { StateHasher } from '@domain/core/StateHasher';
import { REGION_NEST, REGION_PLANT, REGION_SURFACE } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';

const hash = (corpses: Corpses) => new StateHasher().add(corpses).digest();

/** Position (mm) and orientation quaternion, as the work lays a body down. */
const POSE = [4, -30, 6, 0, 0.6, 0, 0.8];
const NO_POSE = new Array<number>(CORPSE_POSE_FLOATS).fill(0);

function body(id: number, change: Partial<CorpseData> = {}): CorpseData {
  return {
    id,
    caste: 'worker',
    massMg: 1.5,
    diedAt: 1_000 * id,
    region: REGION_NEST,
    cell: 10 + id,
    pose: POSE,
    ...change,
  };
}

describe('Corpses', () => {
  it('knows what an ant can die of', () => {
    expect(DEATH_CAUSES).toEqual([
      'age',
      'hunger',
      'thirst',
      'fight',
      'spider',
      'flood',
      'wild',
      'bird',
      'antlion',
      'toad',
      'lizard',
    ]);
  });

  it('takes a body without a place: the work lays it down later', () => {
    const corpses = new Corpses();
    corpses.add(5, 'worker', 1.5, 7_000);
    expect(corpses.items).toEqual([
      {
        id: 5,
        caste: 'worker',
        massMg: 1.5,
        diedAt: 7_000,
        region: UNPLACED,
        cell: UNPLACED,
        pose: NO_POSE,
      },
    ]);
    expect(corpses.byId(5)).toBe(corpses.items[0]);
    expect(corpses.byId(6)).toBeNull();
  });

  it('lays a body down where its ant stood, reading the pose from an offset', () => {
    const corpses = new Corpses();
    corpses.add(5, 'worker', 1.5, 7_000);
    corpses.place(5, REGION_SURFACE, 42, new Float32Array([9, 9, 1, 2, 3, 0, 0, 0, 1]), 2);
    expect(corpses.byId(5)).toMatchObject({
      region: REGION_SURFACE,
      cell: 42,
      pose: [1, 2, 3, 0, 0, 0, 1],
      massMg: 1.5,
      diedAt: 7_000,
    });
    expect(() => corpses.place(6, REGION_NEST, 1, POSE)).toThrow(RangeError);
  });

  it('keeps the bodies in the order of dying, and takes one away', () => {
    const corpses = new Corpses();
    for (const id of [3, 8, 5]) corpses.add(id, 'worker', 1, id);
    expect(corpses.remove(8)).toMatchObject({ id: 8 });
    expect(corpses.items.map((corpse) => corpse.id)).toEqual([3, 5]);
    expect(corpses.remove(8)).toBeNull();
    expect(corpses.byId(8)).toBeNull();
  });

  it('counts and weighs only the bodies that lie in the nest', () => {
    const corpses = new Corpses([
      body(1, { massMg: 1.5 }),
      body(2, { massMg: 25, caste: 'queen' }),
      body(3, { massMg: 4, region: REGION_SURFACE }),
      body(4, { massMg: 8, region: REGION_PLANT + 1 }),
      body(5, { massMg: 16, region: UNPLACED, cell: UNPLACED }),
    ]);
    expect(corpses.inNest).toBe(2);
    expect(corpses.nestMg).toBe(26.5);
    corpses.place(5, REGION_NEST, 3, POSE);
    expect([corpses.inNest, corpses.nestMg]).toEqual([3, 42.5]);
    corpses.remove(2);
    expect([corpses.inNest, corpses.nestMg]).toEqual([2, 17.5]);
  });

  it('grows its version with every change, and only then', () => {
    const corpses = new Corpses();
    const v0 = corpses.version;
    corpses.add(1, 'worker', 1, 0);
    const v1 = corpses.version;
    expect(v1).toBeGreaterThan(v0);
    corpses.place(1, REGION_NEST, 4, POSE);
    const v2 = corpses.version;
    expect(v2).toBeGreaterThan(v1);
    expect(corpses.remove(9)).toBeNull();
    expect(corpses.byId(1)).not.toBeNull();
    expect(corpses.version).toBe(v2);
    corpses.remove(1);
    expect(corpses.version).toBeGreaterThan(v2);
  });

  it('comes back from its save data as it was', () => {
    const corpses = new Corpses();
    corpses.add(2, 'worker', 1.2, 500);
    corpses.add(1, 'queen', 25, 900);
    corpses.place(2, REGION_NEST, 77, POSE);
    const restored = new Corpses(corpses.data());
    expect(restored.data()).toEqual(corpses.data());
    expect(restored.items.map((corpse) => corpse.id)).toEqual([2, 1]);
    expect(hash(restored)).toBe(hash(corpses));
  });

  it('copies what it is given and what it gives: the save and the model share nothing', () => {
    const pose = [...POSE];
    const corpses = new Corpses([body(1, { pose })]);
    pose[0] = 999;
    expect(corpses.byId(1)?.pose).toEqual(POSE);
    const data = corpses.data();
    (data[0]?.pose as number[])[1] = 999;
    data.pop();
    expect(corpses.data()).toEqual([body(1)]);
  });

  it('never holds two bodies of one ant', () => {
    const corpses = new Corpses();
    corpses.add(4, 'worker', 1, 0);
    expect(() => corpses.add(4, 'worker', 1, 5)).toThrow(RangeError);
    expect(() => new Corpses([body(4), body(4)])).toThrow(RangeError);
    expect(corpses.items).toHaveLength(1);
  });

  it.each([
    ['an id of zero', { id: 0 }],
    ['a fraction of an id', { id: 1.5 }],
    ['a negative mass', { massMg: -1 }],
    ['a mass that is not a number', { massMg: Number.NaN }],
    ['a time of death that is not finite', { diedAt: Number.POSITIVE_INFINITY }],
    ['a pose that is too short', { pose: POSE.slice(1) }],
  ])('refuses a body with %s', (_name, change) => {
    expect(() => new Corpses([body(1, change)])).toThrow(RangeError);
    if (!('pose' in change)) {
      const { id, massMg, diedAt } = body(1, change);
      expect(() => new Corpses().add(id, 'worker', massMg, diedAt)).toThrow(RangeError);
    }
  });

  it('hashes who lies where', () => {
    const of = (corpse: CorpseData) => hash(new Corpses([corpse]));
    const base = of(body(1));
    expect(of(body(1))).toBe(base);
    expect(hash(new Corpses())).not.toBe(base);
    const changes: Partial<CorpseData>[] = [
      { id: 2 },
      { caste: 'queen' },
      { massMg: 2 },
      { diedAt: 1 },
      { region: REGION_SURFACE },
      { cell: 12 },
      { pose: [4, -30, 6.5, 0, 0.6, 0, 0.8] },
      { region: UNPLACED, cell: UNPLACED },
    ];
    for (const change of changes) expect(of(body(1, change))).not.toBe(base);
  });
});
