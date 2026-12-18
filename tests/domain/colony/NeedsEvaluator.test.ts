import { MORTALITY_BALANCE } from '@content/balance/mortality';
import { Colony } from '@domain/colony/Colony';
import { NeedsEvaluator, type NeedsScale } from '@domain/colony/NeedsEvaluator';
import { Population } from '@domain/colony/Population';
import { Stores } from '@domain/colony/Stores';
import { REGION_NEST, REGION_SURFACE } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { listener } from '../../support/mortalityFixtures';
import { POLICIES, SPECIES } from '../../support/ruleFixtures';

const SCALE: NeedsScale = {
  fullBioDays: 40,
  lowBelow: 35,
  criticalBelow: 15,
  humidity: { dry: 0.15, moist: 0.35 },
  cleanliness: { dirtyMgPerAnt: 0.4 },
};
const evaluator = new NeedsEvaluator(SPECIES, SCALE);

/** The starting colony's ants with `days` of their sugar use and `proteinDays` of protein. */
function stocked(days: number, proteinDays = days): Colony {
  const { population } = testColony();
  return new Colony(
    population,
    new Stores({
      sugar: SPECIES.colonyNeed(population, 'sugar') * days,
      protein: SPECIES.colonyNeed(population, 'protein') * proteinDays,
      water: 0,
    }),
  );
}

describe('NeedsEvaluator', () => {
  it('shows the water store like the food, and humidity from the brood chamber’s soil', () => {
    const { population } = testColony();
    const colony = new Colony(
      population,
      new Stores({ sugar: 0, protein: 0, water: SPECIES.colonyNeed(population, 'water') * 10 }),
    );
    const report = evaluator.evaluate(colony, 0.3);
    expect(report.water.level).toBeCloseTo(25);
    expect(report.water.status).toBe('low');
    expect(report.water.bioDaysLeft).toBeCloseTo(10);
    expect(report.humidity).toMatchObject({ status: 'ok', moisture: 0.3, storeMg: 0 });
    expect(report.humidity.level).toBeCloseTo(75);
    expect(evaluator.evaluate(colony, 0.1).humidity).toMatchObject({
      level: 0,
      status: 'critical',
    });
    expect(evaluator.evaluate(colony, 0.9).humidity.level).toBe(100);
    // Without a garden the soil does not dry out.
    expect(evaluator.evaluate(colony).humidity).toMatchObject({ level: 100, moisture: null });
  });

  it('shows how many days of the colony’s use each store covers', () => {
    const report = evaluator.evaluate(stocked(20, 4));
    expect(report.sugar.level).toBeCloseTo(50);
    expect(report.sugar.bioDaysLeft).toBeCloseTo(20);
    expect(report.sugar.status).toBe('ok');
    expect(report.protein.level).toBeCloseTo(10);
    expect(report.protein.status).toBe('critical');
    expect(report.sugar.dailyMg).toBeCloseTo(SPECIES.colonyNeed(testColony().population, 'sugar'));
  });

  it('is full at the scale and does not go past it', () => {
    expect(evaluator.evaluate(stocked(40)).sugar.level).toBeCloseTo(100);
    expect(evaluator.evaluate(stocked(400)).sugar.level).toBe(100);
  });

  it('warns low, then critical', () => {
    // Either side of 35 % and of 15 %.
    expect(evaluator.evaluate(stocked(14.01)).sugar.status).toBe('ok');
    expect(evaluator.evaluate(stocked(13.99)).sugar.status).toBe('low');
    expect(evaluator.evaluate(stocked(6.01)).sugar.status).toBe('low');
    expect(evaluator.evaluate(stocked(5.99)).sugar.status).toBe('critical');
    expect(evaluator.evaluate(stocked(0)).sugar).toMatchObject({ level: 0, bioDaysLeft: 0 });
  });

  it('counts a store nobody uses as lasting for ever', () => {
    const empty = new Colony(new Population(), new Stores({ sugar: 0, protein: 3, water: 0 }));
    const report = evaluator.evaluate(empty);
    expect(report.protein.bioDaysLeft).toBe(Number.POSITIVE_INFINITY);
    expect(report.protein.level).toBe(100);
    expect(report.sugar.level).toBe(100);
  });

  it('shows the nest clean, dirtier with every mg of waste per ant (M1-10)', () => {
    const colony = stocked(40);
    const ants = colony.population.agents.length;
    expect(evaluator.cleanlinessOf(colony)).toBe(100);
    expect(evaluator.evaluate(colony).cleanliness).toMatchObject({ level: 100, status: 'ok' });
    colony.waste.add(SCALE.cleanliness.dirtyMgPerAnt * ants * 0.7);
    const report = evaluator.evaluate(colony);
    expect(report.cleanliness.level).toBeCloseTo(30, 9);
    expect(report.cleanliness.status).toBe('low');
    expect(report.cleanliness.storeMg).toBeCloseTo(colony.waste.nestMg, 12);
    expect(report.cleanliness.bioDaysLeft).toBe(Number.POSITIVE_INFINITY);
    // What lies on the midden does not count.
    colony.waste.dump(10);
    expect(evaluator.cleanlinessOf(colony)).toBeCloseTo(30, 9);
    colony.waste.add(100);
    expect(evaluator.evaluate(colony).cleanliness).toMatchObject({ level: 0, status: 'critical' });
  });
});

describe('NeedsEvaluator with a difficulty’s share of the use (M2-03)', () => {
  const kidScale = POLICIES.kid.consumptionScale;
  const gentle = new NeedsEvaluator(SPECIES, SCALE, kidScale);

  it('scales the daily use and the days left, and leaves the level on the species’ scale', () => {
    const colony = stocked(20, 4);
    const real = evaluator.evaluate(colony);
    const scaled = gentle.evaluate(colony);
    for (const kind of ['sugar', 'protein'] as const) {
      expect(scaled[kind].dailyMg).toBeCloseTo(real[kind].dailyMg * kidScale, 12);
      expect(scaled[kind].bioDaysLeft).toBeCloseTo(real[kind].bioDaysLeft / kidScale, 9);
      expect(scaled[kind].level).toBe(real[kind].level);
      expect(scaled[kind].status).toBe(real[kind].status);
      expect(scaled[kind].storeMg).toBe(real[kind].storeMg);
      expect(gentle.levelOf(colony, kind)).toBe(evaluator.levelOf(colony, kind));
    }
    // Half the use: the same store lasts twice as long.
    expect(scaled.sugar.bioDaysLeft).toBeCloseTo(20 / kidScale, 9);
  });

  it('is the species’ own use at a scale of 1, the default', () => {
    const colony = stocked(10);
    expect(new NeedsEvaluator(SPECIES, SCALE, 1).evaluate(colony)).toEqual(
      evaluator.evaluate(colony),
    );
  });

  it('leaves humidity and cleanliness alone', () => {
    const colony = stocked(10);
    colony.waste.add(1);
    const real = evaluator.evaluate(colony, 0.3);
    const scaled = gentle.evaluate(colony, 0.3);
    expect(scaled.humidity).toEqual(real.humidity);
    expect(scaled.cleanliness).toEqual(real.cleanliness);
  });

  it('still counts a store nobody uses as lasting for ever', () => {
    const empty = new Colony(new Population(), new Stores({ sugar: 0, protein: 3, water: 0 }));
    expect(gentle.evaluate(empty).protein).toMatchObject({
      dailyMg: 0,
      bioDaysLeft: Number.POSITIVE_INFINITY,
      level: 100,
    });
  });

  it.each([0, -0.5, Number.NaN])('refuses a use scale of %s', (useScale) => {
    expect(() => new NeedsEvaluator(SPECIES, SCALE, useScale)).toThrow(RangeError);
  });
});

describe('NeedsEvaluator and the dead (M2-03)', () => {
  it('counts a body lying in the nest against its cleanliness, like waste', () => {
    const colony = stocked(40);
    const [first, second] = colony.population.agents.filter((ant) => ant.caste === 'worker');
    if (!first || !second) throw new Error('two workers expected');
    const mass = MORTALITY_BALANCE.corpses.massMg.worker;
    colony.lose(first, 'age', 0, mass, listener());
    colony.lose(second, 'age', 0, mass, listener());
    // Not laid down yet, or lying in the garden: the nest is clean.
    colony.corpses.place(second.id, REGION_SURFACE, 3, [0, 0, 0, 0, 0, 0, 1]);
    expect(evaluator.cleanlinessOf(colony)).toBe(100);
    colony.corpses.place(first.id, REGION_NEST, 3, [0, 0, 0, 0, 0, 0, 1]);
    const dirtyMg = SCALE.cleanliness.dirtyMgPerAnt * colony.population.size;
    const report = evaluator.evaluate(colony).cleanliness;
    expect(report.level).toBeCloseTo((1 - mass / dirtyMg) * 100, 9);
    expect(report.storeMg).toBeCloseTo(mass, 12);
    colony.waste.add(0.5);
    expect(evaluator.evaluate(colony).cleanliness.storeMg).toBeCloseTo(mass + 0.5, 12);
  });

  it('tells a longer time left while the reserve rests, the level unmoved (M2-07g)', () => {
    const working = evaluator.evaluate(stocked(20)).sugar;
    const colony = stocked(20);
    colony.restingWorkers = 6;
    const resting = evaluator.evaluate(colony).sugar;
    expect(resting.level).toBeCloseTo(working.level, 9);
    expect(resting.bioDaysLeft).toBeGreaterThan(working.bioDaysLeft);
  });

  it('keeps the nest cleaner with its waste in a chamber of its own (M5-04)', () => {
    const colony = stocked(40);
    const ants = colony.population.agents.length;
    colony.waste.add(SCALE.cleanliness.dirtyMgPerAnt * ants * 0.6);
    expect(evaluator.cleanlinessOf(colony)).toBeCloseTo(40, 9);
    colony.projects.start('wasteChamber');
    colony.projects.advance(1);
    expect(evaluator.cleanlinessOf(colony)).toBeCloseTo(70, 9);
  });
});
