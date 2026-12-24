import { StateHasher } from '@domain/core/StateHasher';
import { SaveFormatError } from '@domain/sim/saveFields';
import { parseSquads } from '@domain/squad/parseSavedSquads';
import { NOTHING_CARRIED, type SquadData } from '@domain/squad/Squad';
import { Squads } from '@domain/squad/Squads';
import { describe, expect, it } from 'vitest';

/** One bite of a beetle: mostly protein, a little water. */
const BITE = { sugarMg: 0, proteinMg: 0.6, waterMg: 0.25 };

const FIRST: SquadData = {
  slot: 1,
  x: 40,
  z: -20,
  radiusMm: 25,
  item: null,
  prey: null,
  sent: 3,
  attacking: false,
  waitedMs: 0,
  leader: null,
  awake: false,
  ants: [4, 9, 7],
  loads: 0,
  carried: NOTHING_CARRIED,
};
const THIRD: SquadData = { ...FIRST, slot: 3, item: 5, ants: [2, 1], sent: 2 };

const hash = (squads: Squads) => {
  const hasher = new StateHasher();
  squads.hashInto(hasher);
  return hasher.digest();
};

describe('Squads', () => {
  it('knows whose ant each is, and gives out the lowest free slot', () => {
    const squads = new Squads([THIRD, FIRST]);
    expect(squads.list.map(({ slot }) => slot)).toEqual([1, 3]);
    expect([squads.size, squads.of(9)?.slot, squads.of(2)?.slot, squads.of(99)]).toEqual([
      5,
      1,
      3,
      null,
    ]);
    expect(squads.freeSlot(3)).toBe(2);
    squads.form({ ...FIRST, slot: 2, ants: [20] });
    expect(squads.freeSlot(3)).toBeNull();
    expect(() => squads.form({ ...FIRST, slot: 4, ants: [20] })).toThrow(RangeError);
    expect(() => squads.form({ ...FIRST, slot: 2, ants: [21] })).toThrow(RangeError);
  });

  it('wants only the food a squad was sent for', () => {
    const squads = new Squads([FIRST, THIRD]);
    expect([squads.wants(5), squads.wants(6)]).toEqual([true, false]);
  });

  it('counts the loads from the last order, and frees the ants of a squad that ends', () => {
    const squads = new Squads([FIRST, THIRD]);
    squads.of(2)?.took(BITE);
    expect(squads.bySlot(3)?.loads).toBe(1);
    const { slot: _, ants: __, loads: ___, carried: ____, ...order } = FIRST;
    squads.send(3, order);
    expect(squads.bySlot(3)).toMatchObject({ loads: 0, order: { item: null, x: 40 } });
    expect(squads.bySlot(3)?.carried).toEqual(NOTHING_CARRIED);
    const third = squads.bySlot(3);
    if (third) squads.end(third);
    expect([squads.size, squads.has(2), squads.has(9)]).toEqual([3, false, true]);
  });

  it('loses the ants that are gone, and grows its version with every change', () => {
    const squads = new Squads([FIRST]);
    const before = squads.version;
    squads.keep((id) => id !== 9);
    squads.drop(4);
    expect(squads.data()[0]?.ants).toEqual([7]);
    expect(squads.version).toBe(before + 2);
  });

  it('goes through a save, and a changed save is another state', () => {
    const squads = new Squads([FIRST, THIRD]);
    squads.of(9)?.took(BITE);
    const saved = parseSquads(JSON.parse(JSON.stringify(squads.data())));
    expect(saved).toEqual([{ ...FIRST, loads: 1, carried: BITE }, THIRD]);
    expect(hash(new Squads(saved))).toBe(hash(squads));
    expect(hash(new Squads([FIRST, THIRD]))).not.toBe(hash(squads));
    expect(hash(new Squads([{ ...FIRST, awake: true }]))).not.toBe(hash(new Squads([FIRST])));
    expect(parseSquads([])).toEqual([]);
    // One whose last ant has just gone ends at the next look, also after a save.
    expect(parseSquads([{ ...FIRST, ants: [] }])).toHaveLength(1);
  });

  it('refuses a broken save', () => {
    for (const broken of [
      undefined,
      null,
      [{ ...FIRST, ants: [3, 3] }],
      [FIRST, { ...THIRD, ants: [4] }],
      [FIRST, { ...THIRD, slot: 1 }],
      [{ ...FIRST, slot: 0 }],
      [{ ...FIRST, radiusMm: 0 }],
      [{ ...FIRST, x: Number.NaN }],
      [{ ...FIRST, loads: -1 }],
      [{ ...FIRST, awake: 1 }],
      [{ ...FIRST, attacking: 1 }],
      [{ ...FIRST, waitedMs: -1 }],
      [{ ...FIRST, prey: 0.5 }],
    ]) {
      expect(() => parseSquads(broken)).toThrow(SaveFormatError);
    }
  });
});
