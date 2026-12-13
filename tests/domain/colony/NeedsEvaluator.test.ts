import { Colony } from '@domain/colony/Colony';
import { NeedsEvaluator, type NeedsScale } from '@domain/colony/NeedsEvaluator';
import { Population } from '@domain/colony/Population';
import { Stores } from '@domain/colony/Stores';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { SPECIES } from '../../support/ruleFixtures';

const SCALE: NeedsScale = { fullBioDays: 40, lowBelow: 35, criticalBelow: 15 };
const evaluator = new NeedsEvaluator(SPECIES, SCALE);

/** The starting colony's ants with `days` of their sugar use and `proteinDays` of protein. */
function stocked(days: number, proteinDays = days): Colony {
  const { population } = testColony();
  return new Colony(
    population,
    new Stores({
      sugar: SPECIES.colonyNeed(population, 'sugar') * days,
      protein: SPECIES.colonyNeed(population, 'protein') * proteinDays,
    }),
  );
}

describe('NeedsEvaluator', () => {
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
    const empty = new Colony(new Population(), new Stores({ sugar: 0, protein: 3 }));
    const report = evaluator.evaluate(empty);
    expect(report.protein.bioDaysLeft).toBe(Number.POSITIVE_INFINITY);
    expect(report.protein.level).toBe(100);
    expect(report.sugar.level).toBe(100);
  });
});
