import { STARTING_BROOD, STARTING_COLONY } from '@content/balance/colony';
import { ANT_NAMES_HU } from '@content/names/antNames';
import { LASIUS_NIGER } from '@content/species/lasiusNiger';
import { STAGE_EGG, STAGE_LARVA, STAGE_PUPA } from '@domain/colony/Brood';
import { Colony } from '@domain/colony/Colony';
import { NameGenerator } from '@domain/colony/NameGenerator';
import {
  type StartingColonySettings,
  startingColony,
  stockReserve,
} from '@domain/colony/startingColony';
import { SeededRng } from '@domain/core/SeededRng';
import { StateHasher } from '@domain/core/StateHasher';
import { bioMs, MS_PER_DAY } from '@domain/core/units';
import { SpeciesProfile } from '@domain/species/SpeciesProfile';
import { describe, expect, it } from 'vitest';

function colony(seed: number, settings: StartingColonySettings = STARTING_COLONY) {
  return startingColony(
    settings,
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

  it('lays a summer nest’s young in the brood chamber, each cohort as far as it is (M2-09)', () => {
    const { brood, population, stores } = colony(3, { ...STARTING_COLONY, brood: STARTING_BROOD });
    const total = (stage: string) =>
      STARTING_BROOD.filter((c) => c.stage === stage).reduce((n, c) => n + c.count, 0);
    expect(brood.count(STAGE_EGG)).toBe(total('egg'));
    expect(brood.count(STAGE_LARVA)).toBe(total('larva'));
    expect(brood.count(STAGE_PUPA)).toBe(total('pupa'));
    expect(brood.size).toBe(STARTING_BROOD.length);
    for (let k = 0; k < brood.size; k++) {
      expect(brood.zoneAt(k)).toBe(2);
      const young = STARTING_BROOD.find((c) => -c.ageDays * MS_PER_DAY === brood.laidAtOf(k));
      expect(brood.progressAt(k)).toBe(young?.progress);
    }
    // Oldest first: the pupae nearest to hatching lead.
    expect(brood.stageAt(0)).toBe(STAGE_PUPA);
    // The reserve feeds the young too: a full meter.
    expect(stores.amount('sugar')).toBeCloseTo(
      SPECIES.dailyUse(population, brood, 'sugar') * STARTING_COLONY.reserveBioDays,
    );
  });
});
