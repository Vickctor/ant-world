import { STARTING_COLONY } from '@content/balance/colony';
import { ANT_NAMES_HU } from '@content/names/antNames';
import { LASIUS_NIGER } from '@content/species/lasiusNiger';
import { Colony } from '@domain/colony/Colony';
import { NameGenerator } from '@domain/colony/NameGenerator';
import { startingColony, stockReserve } from '@domain/colony/startingColony';
import { SeededRng } from '@domain/core/SeededRng';
import { StateHasher } from '@domain/core/StateHasher';
import { bioMs, MS_PER_DAY } from '@domain/core/units';
import { SpeciesProfile } from '@domain/species/SpeciesProfile';
import { describe, expect, it } from 'vitest';

function colony(seed: number) {
  return startingColony(
    STARTING_COLONY,
    2,
    bioMs(0),
    new NameGenerator(ANT_NAMES_HU, new SeededRng(seed).fork('names')),
    new SeededRng(seed).fork('colony'),
    SPECIES,
  );
}

const SPECIES = new SpeciesProfile(LASIUS_NIGER);

describe('startingColony', () => {
  it('is a queen in the brood chamber and twelve named workers of mixed ages', () => {
    const { queen, population } = colony(42);
    expect(queen?.id).toBe(1);
    expect(queen?.chamber).toBe(2);
    expect(ANT_NAMES_HU.queens).toContain(queen?.name);
    expect(population.countBy('worker')).toBe(12);
    const workers = population.agents.filter((a) => a.caste === 'worker');
    expect(new Set(workers.map((a) => a.name)).size).toBe(12);
    const ages = workers.map((a) => a.ageAt(bioMs(0)) / MS_PER_DAY);
    for (const age of ages) {
      expect(age).toBeGreaterThanOrEqual(STARTING_COLONY.workerAgeDays[0]);
      expect(age).toBeLessThanOrEqual(STARTING_COLONY.workerAgeDays[1]);
    }
    expect(Math.max(...ages) - Math.min(...ages)).toBeGreaterThan(10);
    expect((queen?.ageAt(bioMs(0)) ?? 0) / MS_PER_DAY).toBeGreaterThanOrEqual(
      STARTING_COLONY.queenAgeDays[0],
    );
  });

  it('is the same colony for the same seed', () => {
    const digest = (seed: number) => new StateHasher().add(colony(seed)).digest();
    expect(digest(42)).toBe(digest(42));
    expect(digest(42)).not.toBe(digest(43));
  });

  it('stores food for the colony’s use over the reserve days', () => {
    const { population, stores } = colony(3);
    for (const resource of ['sugar', 'protein'] as const) {
      expect(stores.amount(resource)).toBeCloseTo(
        SPECIES.colonyNeed(population, resource) * STARTING_COLONY.reserveBioDays,
      );
    }
  });

  it('stocks a colony that has no stores yet', () => {
    const empty = new Colony(colony(3).population);
    stockReserve(empty, SPECIES, 10);
    expect(empty.stores.amount('sugar')).toBeCloseTo(
      SPECIES.colonyNeed(empty.population, 'sugar') * 10,
    );
  });
});
