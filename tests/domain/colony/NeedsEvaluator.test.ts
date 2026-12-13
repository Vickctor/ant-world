import { Colony } from '@domain/colony/Colony';
import { NeedsEvaluator, type NeedsScale } from '@domain/colony/NeedsEvaluator';
import { Population } from '@domain/colony/Population';
import { Stores } from '@domain/colony/Stores';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { SPECIES } from '../../support/ruleFixtures';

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
