import type { SavedLife } from '@domain/colony/AntLife';
import type { CorpseData } from '@domain/colony/Corpses';
import { parseSaveGame } from '@domain/sim/parseSaveGame';
import type { SaveGame } from '@domain/sim/SaveGame';
import { describe, expect, it } from 'vitest';
import { changeAt, gameWithLosses, refusedField } from '../../support/mortalityFixtures';
import { MATERIALS } from '../../support/soilFixtures';

/** A save with two bodies (one laid in the nest, one not laid down yet) and a remembered ant. */
function saveWithLosses(): SaveGame {
  return gameWithLosses().simulation.save();
}

/** [the field the error names, the field to change, its new value from the old one] */
type Case = [string, string, (old: unknown) => unknown];

const HARDSHIP = 'world.colony.hardship';
const CORPSES = 'world.colony.corpses';
const DEPARTED = 'world.colony.departed';

describe('parseSaveGame: the colony’s hardship (schema 14)', () => {
  const cases: Case[] = [
    [HARDSHIP, HARDSHIP, () => null],
    [HARDSHIP, HARDSHIP, () => [0, 0, 0]],
    [HARDSHIP, HARDSHIP, () => undefined],
    [`${HARDSHIP}.hungerDays`, `${HARDSHIP}.hungerDays`, () => -1],
    [`${HARDSHIP}.thirstDays`, `${HARDSHIP}.thirstDays`, () => Number.NaN],
    [`${HARDSHIP}.proteinDays`, `${HARDSHIP}.proteinDays`, () => '2'],
    [`${HARDSHIP}.proteinDays`, `${HARDSHIP}.proteinDays`, () => undefined],
    [`${HARDSHIP}.hungerDeaths`, `${HARDSHIP}.hungerDeaths`, () => 1],
    [`${HARDSHIP}.hungerDeaths`, `${HARDSHIP}.hungerDeaths`, () => -0.1],
    [`${HARDSHIP}.thirstDeaths`, `${HARDSHIP}.thirstDeaths`, () => 1.5],
    [`${HARDSHIP}.thirstDeaths`, `${HARDSHIP}.thirstDeaths`, () => null],
    [`${HARDSHIP}.broodMeals`, `${HARDSHIP}.broodMeals`, () => 1],
    [`${HARDSHIP}.broodMeals`, `${HARDSHIP}.broodMeals`, () => Number.POSITIVE_INFINITY],
  ];

  it.each(cases)('refuses a bad %s (%s)', (expected, field, change) => {
    expect(refusedField(saveWithLosses(), field, change)).toBe(expected);
  });

  it('takes days beyond one, and a fraction just below a whole death', () => {
    const save = saveWithLosses();
    expect(refusedField(save, `${HARDSHIP}.hungerDays`, () => 40)).toBeNull();
    expect(refusedField(save, `${HARDSHIP}.hungerDeaths`, () => 0.999)).toBeNull();
    expect(refusedField(save, `${HARDSHIP}.broodMeals`, () => 0)).toBeNull();
  });
});

describe('parseSaveGame: the bodies (schema 14)', () => {
  /** The body laid in the nest is the first, the one not laid down yet the second. */
  const laid = `${CORPSES}.0`;
  const unlaid = `${CORPSES}.1`;
  const cases: Case[] = [
    [CORPSES, CORPSES, () => ({})],
    [CORPSES, CORPSES, () => null],
    [`${CORPSES}[0]`, laid, () => 5],
    [`${CORPSES}[0].id`, `${laid}.id`, () => 0],
    [`${CORPSES}[0].id`, `${laid}.id`, () => 2.5],
    [`${CORPSES}[0].id`, `${laid}.id`, () => '2'],
    // An id the colony has not given out yet.
    [`${CORPSES}[0].id`, `${laid}.id`, () => 999],
    [
      `${CORPSES}[1].id`,
      CORPSES,
      (old) => {
        const [first, second] = old as CorpseData[];
        return [first, { ...second, id: first?.id }];
      },
    ],
    [`${CORPSES}[0].caste`, `${laid}.caste`, () => 'drone'],
    [`${CORPSES}[0].massMg`, `${laid}.massMg`, () => -1],
    [`${CORPSES}[0].massMg`, `${laid}.massMg`, () => Number.NaN],
    [`${CORPSES}[0].diedAt`, `${laid}.diedAt`, () => Number.POSITIVE_INFINITY],
    [`${CORPSES}[0].diedAt`, `${laid}.diedAt`, () => null],
    [`${CORPSES}[0].region`, `${laid}.region`, () => -2],
    [`${CORPSES}[0].region`, `${laid}.region`, () => 0.5],
    [`${CORPSES}[0].cell`, `${laid}.cell`, () => -2],
    [`${CORPSES}[0].cell`, `${laid}.cell`, () => 1.5],
    // Laid down in a region, but on no cell; and on a cell, but in no region.
    [`${CORPSES}[0].cell`, `${laid}.cell`, () => -1],
    [`${CORPSES}[1].cell`, `${unlaid}.cell`, () => 3],
    [`${CORPSES}[0].cell`, `${laid}.region`, () => -1],
    [`${CORPSES}[0].pose`, `${laid}.pose`, () => 'lying'],
    [`${CORPSES}[0].pose`, `${laid}.pose`, (old) => (old as number[]).slice(1)],
    [`${CORPSES}[0].pose`, `${laid}.pose`, (old) => [...(old as number[]), 0]],
    [`${CORPSES}[0].pose[2]`, `${laid}.pose.2`, () => Number.NaN],
    [`${CORPSES}[1].pose[6]`, `${unlaid}.pose.6`, () => '1'],
  ];

  it.each(cases)('refuses a bad %s (%s)', (expected, field, change) => {
    expect(refusedField(saveWithLosses(), field, change)).toBe(expected);
  });

  it('takes a body in the garden, one on a plant, and a colony without bodies', () => {
    const save = saveWithLosses();
    expect(refusedField(save, `${laid}.region`, () => 0)).toBeNull();
    expect(refusedField(save, `${laid}.region`, () => 7)).toBeNull();
    expect(refusedField(save, CORPSES, () => [])).toBeNull();
  });
});

describe('parseSaveGame: the remembered ants (schema 14)', () => {
  const first = `${DEPARTED}.0`;
  const cases: Case[] = [
    [DEPARTED, DEPARTED, () => ({})],
    [DEPARTED, DEPARTED, () => undefined],
    [`${DEPARTED}[0]`, first, () => 'Morzsa'],
    [`${DEPARTED}[0].id`, `${first}.id`, () => 0],
    [`${DEPARTED}[0].id`, `${first}.id`, () => 1.5],
    [`${DEPARTED}[0].id`, `${first}.id`, () => 999],
    [`${DEPARTED}[0].caste`, `${first}.caste`, () => 'drone'],
    [`${DEPARTED}[0].name`, `${first}.name`, () => ' '],
    [`${DEPARTED}[0].name`, `${first}.name`, () => 'x'.repeat(33)],
    [`${DEPARTED}[0].name`, `${first}.name`, () => 7],
    [`${DEPARTED}[0].bornAt`, `${first}.bornAt`, () => Number.NaN],
    [`${DEPARTED}[0].leftAt`, `${first}.leftAt`, () => '5'],
    [`${DEPARTED}[0].cause`, `${first}.cause`, () => 'boredom'],
    [`${DEPARTED}[0].cause`, `${first}.cause`, () => undefined],
    [`${DEPARTED}[0].life`, `${first}.life`, () => null],
    [`${DEPARTED}[0].life.loads`, `${first}.life.loads`, () => -1],
    [`${DEPARTED}[0].life.feedings`, `${first}.life.feedings`, () => 1.5],
    [`${DEPARTED}[0].life.outsideMs`, `${first}.life.outsideMs`, () => -1],
    [`${DEPARTED}[0].life.firstOutAt`, `${first}.life.firstOutAt`, () => 'never'],
    [`${DEPARTED}[0].life.firstLoadAt`, `${first}.life.firstLoadAt`, () => Number.NaN],
    [`${DEPARTED}[0].life.firstMilkingAt`, `${first}.life.firstMilkingAt`, () => undefined],
  ];

  it.each(cases)('refuses a bad %s (%s)', (expected, field, change) => {
    expect(refusedField(saveWithLosses(), field, change)).toBe(expected);
  });

  it('takes every way of going, and a colony that remembers nobody', () => {
    const save = saveWithLosses();
    for (const cause of ['age', 'hunger', 'thirst', 'farewell']) {
      expect(refusedField(save, `${first}.cause`, () => cause)).toBeNull();
    }
    expect(refusedField(save, DEPARTED, () => [])).toBeNull();
  });
});

describe('parseSaveGame: an ant’s story (schema 14)', () => {
  /** Ant 0 is the queen, ant 2 a worker. */
  const queen = 'world.colony.ants.0';
  const worker = 'world.colony.ants.2';
  const cases: Case[] = [
    [`${worker}.life`, `${worker}.life`, () => undefined],
    [`${worker}.life`, `${worker}.life`, () => []],
    [`${worker}.life.loads`, `${worker}.life.loads`, () => -1],
    [`${worker}.life.milkings`, `${worker}.life.milkings`, () => '1'],
    [`${worker}.life.feedings`, `${worker}.life.feedings`, () => 0.5],
    [`${worker}.life.cleanings`, `${worker}.life.cleanings`, () => undefined],
    [`${worker}.life.outsideMs`, `${worker}.life.outsideMs`, () => Number.NaN],
    [`${worker}.life.outsideMs`, `${worker}.life.outsideMs`, () => -5],
    [`${worker}.life.firstOutAt`, `${worker}.life.firstOutAt`, () => Number.POSITIVE_INFINITY],
    [`${worker}.life.firstLoadAt`, `${worker}.life.firstLoadAt`, () => false],
    [`${worker}.life.firstMilkingAt`, `${worker}.life.firstMilkingAt`, () => '0'],
    [`${worker}.familiar`, `${worker}.familiar`, () => 'yes'],
    [`${worker}.familiar`, `${worker}.familiar`, () => undefined],
    [`${worker}.leaving`, `${worker}.leaving`, () => 0],
    [`${worker}.leaving`, `${worker}.leaving`, () => null],
    // Only a queen has a condition, and she always has one.
    [`${worker}.condition`, `${worker}.condition`, () => 1],
    [`${worker}.condition`, `${worker}.condition`, () => undefined],
    [`${queen}.condition`, `${queen}.condition`, () => null],
    [`${queen}.condition`, `${queen}.condition`, () => 1.01],
    [`${queen}.condition`, `${queen}.condition`, () => -0.1],
    [`${queen}.condition`, `${queen}.condition`, () => 'well'],
    [`${queen}.life`, `${queen}.life`, () => null],
    [`${queen}.familiar`, `${queen}.familiar`, () => 1],
  ];

  it.each(cases)('refuses a bad %s (%s)', (expected, field, change) => {
    expect(refusedField(saveWithLosses(), field, change)).toBe(expected);
  });

  it('takes a queen at the end of her strength, and firsts from before the game began', () => {
    const save = saveWithLosses();
    expect(refusedField(save, `${queen}.condition`, () => 0)).toBeNull();
    expect(refusedField(save, `${worker}.life.firstOutAt`, () => -5_000)).toBeNull();
  });

  it('reads a life story as it was written', () => {
    const life: SavedLife = {
      loads: 4,
      milkings: 1,
      feedings: 0,
      cleanings: 9,
      pellets: 5,
      led: 0,
      outsideMs: 123_456.5,
      chillMs: 7_000,
      firstOutAt: -10,
      firstLoadAt: 0,
      firstMilkingAt: null,
    };
    const save: unknown = structuredClone(saveWithLosses());
    changeAt(save, `${worker}.life`, () => ({ ...life, extra: 'ignored' }));
    expect(parseSaveGame(save, MATERIALS).world.colony?.ants[2]?.life).toEqual(life);
  });
});
