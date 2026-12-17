import {
  Hardship,
  LACK_HUNGER,
  LACK_PROTEIN,
  LACK_THIRST,
  LACKS,
  NO_HARDSHIP,
  type SavedHardship,
} from '@domain/colony/Hardship';
import { StateHasher } from '@domain/core/StateHasher';
import { describe, expect, it } from 'vitest';

const hash = (hardship: Hardship) => new StateHasher().add(hardship).digest();

const SAVED: SavedHardship = {
  hungerDays: 12.5,
  thirstDays: 3,
  proteinDays: 1.25,
  hungerDeaths: 0.4,
  thirstDeaths: 0.9,
  drowned: 0.3,
  broodMeals: 0.3,
  chilled: 0.2,
};

describe('Hardship', () => {
  it('starts with no lack behind the colony', () => {
    const hardship = new Hardship();
    expect(hardship.data()).toEqual(NO_HARDSHIP);
    expect([...hardship.days]).toEqual([0, 0, 0]);
    expect([...hardship.short]).toEqual([0, 0, 0]);
  });

  it('keeps a clock for each lack, in the order of LACKS', () => {
    expect(LACKS[LACK_HUNGER]).toBe('hunger');
    expect(LACKS[LACK_THIRST]).toBe('thirst');
    expect(LACKS[LACK_PROTEIN]).toBe('protein');
    const hardship = new Hardship(SAVED);
    expect(hardship.days[LACK_HUNGER]).toBe(SAVED.hungerDays);
    expect(hardship.days[LACK_THIRST]).toBe(SAVED.thirstDays);
    expect(hardship.days[LACK_PROTEIN]).toBe(SAVED.proteinDays);
    expect(hardship.deaths[LACK_HUNGER]).toBe(SAVED.hungerDeaths);
    expect(hardship.deaths[LACK_THIRST]).toBe(SAVED.thirstDeaths);
    expect(hardship.broodMeals).toBe(SAVED.broodMeals);
  });

  it('comes back from its save data as it was', () => {
    const hardship = new Hardship(SAVED);
    expect(hardship.data()).toEqual(SAVED);
    expect(hash(new Hardship(hardship.data()))).toBe(hash(hardship));
  });

  it('says how far into its patience the colony is, 0 to 1', () => {
    const hardship = new Hardship(SAVED);
    expect(hardship.level(LACK_HUNGER, 50)).toBeCloseTo(0.25, 12);
    expect(hardship.level(LACK_THIRST, 3)).toBe(1);
    expect(hardship.level(LACK_THIRST, 2)).toBe(1);
    expect(new Hardship().level(LACK_HUNGER, 20)).toBe(0);
    // No patience at all: nothing to be part way through.
    expect(hardship.level(LACK_HUNGER, 0)).toBe(0);
  });

  it.each([
    ['negative days', { hungerDays: -1 }],
    ['days that are not a number', { thirstDays: Number.NaN }],
    ['a negative fraction of a death', { hungerDeaths: -0.1 }],
    ['a negative fraction of a meal', { broodMeals: -0.5 }],
  ])('refuses %s', (_name, change) => {
    expect(() => new Hardship({ ...NO_HARDSHIP, ...change })).toThrow(RangeError);
  });

  it('hashes the clocks and the fractions carried over', () => {
    const base = hash(new Hardship(SAVED));
    const changes: Partial<SavedHardship>[] = [
      { hungerDays: 12.6 },
      { thirstDays: 0 },
      { proteinDays: 2 },
      { hungerDeaths: 0.5 },
      { thirstDeaths: 0 },
      { broodMeals: 0.31 },
    ];
    for (const change of changes) {
      expect(hash(new Hardship({ ...SAVED, ...change }))).not.toBe(base);
    }
  });

  it('neither saves nor hashes the last step’s unmet shares: the rules set them anew', () => {
    const hardship = new Hardship(SAVED);
    const base = hash(hardship);
    hardship.short[LACK_HUNGER] = 1;
    hardship.short[LACK_THIRST] = 0.5;
    expect(hash(hardship)).toBe(base);
    expect(hardship.data()).toEqual(SAVED);
    expect([...new Hardship(hardship.data()).short]).toEqual([0, 0, 0]);
  });
});
