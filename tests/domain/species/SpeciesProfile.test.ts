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
});
