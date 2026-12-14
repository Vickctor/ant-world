import { LASIUS_NIGER } from '@content/species/lasiusNiger';
import { SpeciesProfile } from '@domain/species/SpeciesProfile';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';

describe('SpeciesProfile', () => {
  it('serves the daily food of each caste and of a whole colony', () => {
    const species = new SpeciesProfile(LASIUS_NIGER);
    const { population } = testColony();
    expect(species.dailyNeed('worker', 'sugar')).toBe(LASIUS_NIGER.dailyFoodMg.worker.sugar);
    expect(species.colonyNeed(population, 'protein')).toBeCloseTo(
      12 * LASIUS_NIGER.dailyFoodMg.worker.protein + LASIUS_NIGER.dailyFoodMg.queen.protein,
    );
  });

  it('refuses a negative or missing amount', () => {
    const bad = (sugar: number) =>
      new SpeciesProfile({
        ...LASIUS_NIGER,
        dailyFoodMg: { ...LASIUS_NIGER.dailyFoodMg, worker: { sugar, protein: 0, water: 0 } },
      });
    expect(() => bad(-0.1)).toThrow(RangeError);
    expect(() => bad(Number.NaN)).toThrow(RangeError);
    expect(() => bad(0)).not.toThrow();
  });

  it('lets the young nurse and the old forage: a negative width falls with age (M2-02)', () => {
    const species = new SpeciesProfile(LASIUS_NIGER);
    const { midDays } = LASIUS_NIGER.workAffinity.nurse;
    expect(species.workAffinity('nurse', 2, 'worker')).toBeGreaterThan(0.9);
    expect(species.workAffinity('nurse', midDays, 'worker')).toBeCloseTo(0.5);
    expect(species.workAffinity('nurse', 120, 'worker')).toBeLessThan(0.01);
    expect(species.workAffinity('forage', 2, 'worker')).toBeLessThan(0.1);
    expect(species.workAffinity('forage', 120, 'worker')).toBeGreaterThan(0.99);
    // A queen does none of the workers' work.
    expect(species.workAffinity('nurse', 2, 'queen')).toBe(0);
  });

  it('refuses an age curve without a width', () => {
    const curve = (widthDays: number) =>
      new SpeciesProfile({
        ...LASIUS_NIGER,
        workAffinity: { ...LASIUS_NIGER.workAffinity, nurse: { midDays: 30, widthDays } },
      });
    expect(() => curve(0)).toThrow(RangeError);
    expect(() => curve(Number.NaN)).toThrow(RangeError);
    expect(() => curve(-8)).not.toThrow();
  });
});
