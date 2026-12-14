import { Colony } from '@domain/colony/Colony';
import { Stores } from '@domain/colony/Stores';
import { type BioMs, bioMs, MS_PER_DAY, MS_PER_SECOND } from '@domain/core/units';
import { Metabolism } from '@domain/rules/Metabolism';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { applyInSteps, ruleContext, SPECIES } from '../../support/ruleFixtures';

/** The starting colony's ants with the given stores. */
function colonyWith(sugar: number, protein: number): Colony {
  return new Colony(testColony().population, new Stores({ sugar, protein, water: 0 }));
}

function dailyUse(colony: Colony) {
  return {
    sugar: SPECIES.colonyNeed(colony.population, 'sugar'),
    protein: SPECIES.colonyNeed(colony.population, 'protein'),
  };
}

describe('Metabolism', () => {
  it('takes each ant’s daily food in proportion to the time passed', () => {
    const colony = colonyWith(100, 100);
    const use = dailyUse(colony);
    new Metabolism().apply(ruleContext(colony), bioMs(MS_PER_DAY / 4));
    expect(colony.stores.amount('sugar')).toBeCloseTo(100 - use.sugar / 4, 9);
    expect(colony.stores.amount('protein')).toBeCloseTo(100 - use.protein / 4, 9);
  });

  it('gives the queen more than a worker', () => {
    for (const resource of ['sugar', 'protein'] as const) {
      expect(SPECIES.dailyNeed('queen', resource)).toBeGreaterThan(
        SPECIES.dailyNeed('worker', resource),
      );
    }
  });

  it('stops at an empty store', () => {
    const colony = colonyWith(0.01, 0);
    new Metabolism().apply(ruleContext(colony), bioMs(30 * MS_PER_DAY));
    expect(colony.stores.amount('sugar')).toBe(0);
    expect(colony.stores.amount('protein')).toBe(0);
  });

  it('does nothing without time', () => {
    const colony = colonyWith(5, 5);
    new Metabolism().apply(ruleContext(colony), bioMs(0));
    expect(colony.stores.amount('sugar')).toBe(5);
  });

  // The rules' contract (docs/ARCHITECTURE.md "Szabályok"): live play and the catch-up after
  // an absence run the same code with different steps, and must agree.
  describe('is step-size independent', () => {
    const cases: readonly [string, number, BioMs][] = [
      ['300 × 1 s against 1 × 300 s', 300, bioMs(300 * MS_PER_SECOND)],
      ['a day in seconds against one step', 86_400, bioMs(MS_PER_DAY)],
      ['ten days in hours against one step', 240, bioMs(10 * MS_PER_DAY)],
    ];

    it.each(cases)('%s', (_name, steps, total) => {
      const fine = colonyWith(1_000, 1_000);
      const coarse = colonyWith(1_000, 1_000);
      applyInSteps(new Metabolism(), ruleContext(fine), total, steps);
      new Metabolism().apply(ruleContext(coarse), total);
      for (const resource of ['sugar', 'protein'] as const) {
        expect(fine.stores.amount(resource)).toBeCloseTo(coarse.stores.amount(resource), 6);
      }
    });

    it('also when the store runs out in between', () => {
      const use = dailyUse(colonyWith(0, 0));
      // Enough for two and a half days; the run lasts four.
      const start = { sugar: use.sugar * 2.5, protein: use.protein * 2.5, water: 0 };
      const fine = colonyWith(start.sugar, start.protein);
      const coarse = colonyWith(start.sugar, start.protein);
      applyInSteps(new Metabolism(), ruleContext(fine), bioMs(4 * MS_PER_DAY), 96);
      new Metabolism().apply(ruleContext(coarse), bioMs(4 * MS_PER_DAY));
      expect(fine.stores.amount('sugar')).toBe(0);
      expect(coarse.stores.amount('sugar')).toBe(0);
      expect(fine.stores.amount('protein')).toBe(coarse.stores.amount('protein'));
    });
  });
});
