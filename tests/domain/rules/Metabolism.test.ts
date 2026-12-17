import { Colony } from '@domain/colony/Colony';
import { LACK_HUNGER, LACK_PROTEIN, LACK_THIRST } from '@domain/colony/Hardship';
import { Stores } from '@domain/colony/Stores';
import { type BioMs, bioMs, MS_PER_DAY, MS_PER_SECOND, mg } from '@domain/core/units';
import { Metabolism } from '@domain/rules/Metabolism';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { applyInSteps, POLICIES, ruleContext, SPECIES } from '../../support/ruleFixtures';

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

  it('takes the colony’s cold share in the cold (M4-02)', () => {
    const colony = colonyWith(100, 100);
    const use = dailyUse(colony);
    colony.appetite = 0.15;
    new Metabolism().apply(ruleContext(colony), bioMs(MS_PER_DAY));
    expect(colony.stores.amount('sugar')).toBeCloseTo(100 - use.sugar * 0.15, 9);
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

describe('Metabolism and the difficulty (M2-03)', () => {
  it('takes the difficulty’s share of the food: half in kid mode', () => {
    const kid = colonyWith(100, 100);
    const normal = colonyWith(100, 100);
    const use = dailyUse(kid);
    const scale = POLICIES.kid.consumptionScale;
    new Metabolism().apply(ruleContext(kid, null, 'kid'), bioMs(MS_PER_DAY / 4));
    new Metabolism().apply(ruleContext(normal), bioMs(MS_PER_DAY / 4));
    expect(kid.stores.amount('sugar')).toBeCloseTo(100 - (use.sugar * scale) / 4, 9);
    expect(kid.stores.amount('protein')).toBeCloseTo(100 - (use.protein * scale) / 4, 9);
    expect(100 - kid.stores.amount('sugar')).toBeCloseTo(
      (100 - normal.stores.amount('sugar')) / 2,
      9,
    );
  });

  it('uses the real amounts in normal and in realistic mode', () => {
    const normal = colonyWith(100, 100);
    const realistic = colonyWith(100, 100);
    new Metabolism().apply(ruleContext(normal), bioMs(MS_PER_DAY));
    new Metabolism().apply(ruleContext(realistic, null, 'realistic'), bioMs(MS_PER_DAY));
    expect(realistic.stores.amount('sugar')).toBe(normal.stores.amount('sugar'));
    expect(normal.stores.amount('sugar')).toBeCloseTo(100 - dailyUse(normal).sugar, 9);
  });

  it('makes a store last twice as long in kid mode', () => {
    const use = dailyUse(colonyWith(0, 0));
    const colony = colonyWith(use.sugar * 3, use.protein * 3);
    const context = ruleContext(colony, null, 'kid');
    new Metabolism().apply(context, bioMs(5.9 * MS_PER_DAY));
    expect(colony.stores.amount('sugar')).toBeGreaterThan(0);
    expect(colony.hardship.short[LACK_HUNGER]).toBe(0);
    new Metabolism().apply(context, bioMs(0.2 * MS_PER_DAY));
    expect(colony.stores.amount('sugar')).toBe(0);
    expect(colony.hardship.short[LACK_HUNGER]).toBeGreaterThan(0);
  });
});

describe('Metabolism’s note of what the colony went without (M2-03)', () => {
  it('notes nothing short while the stores cover the step’s need', () => {
    const colony = colonyWith(100, 100);
    colony.hardship.short.fill(0.7);
    new Metabolism(['sugar', 'protein']).apply(ruleContext(colony), bioMs(MS_PER_DAY));
    expect(colony.hardship.short[LACK_HUNGER]).toBe(0);
    expect(colony.hardship.short[LACK_PROTEIN]).toBe(0);
  });

  it('notes an empty sugar store as hunger, an empty protein store as the lack of protein', () => {
    const hungry = colonyWith(0, 100);
    new Metabolism(['sugar', 'protein']).apply(ruleContext(hungry), bioMs(MS_PER_DAY));
    expect(hungry.hardship.short[LACK_HUNGER]).toBe(1);
    expect(hungry.hardship.short[LACK_PROTEIN]).toBe(0);
    const lean = colonyWith(100, 0);
    new Metabolism(['sugar', 'protein']).apply(ruleContext(lean), bioMs(MS_PER_DAY));
    expect(lean.hardship.short[LACK_HUNGER]).toBe(0);
    expect(lean.hardship.short[LACK_PROTEIN]).toBe(1);
  });

  it('notes the unmet share of the step’s need when a store runs out part way', () => {
    const use = dailyUse(colonyWith(0, 0));
    // Sugar for a quarter of the step, protein for three quarters of it.
    const colony = colonyWith(use.sugar * 0.5, use.protein * 1.5);
    new Metabolism(['sugar', 'protein']).apply(ruleContext(colony), bioMs(2 * MS_PER_DAY));
    expect(colony.hardship.short[LACK_HUNGER]).toBeCloseTo(0.75, 9);
    expect(colony.hardship.short[LACK_PROTEIN]).toBeCloseTo(0.25, 9);
    expect(colony.stores.amount('sugar')).toBe(0);
  });

  it('measures the share against the difficulty’s use, not the species’', () => {
    const use = dailyUse(colonyWith(0, 0));
    // A day of the real use: all a kid-mode colony needs for two days.
    const colony = colonyWith(use.sugar, use.protein);
    new Metabolism(['sugar', 'protein']).apply(
      ruleContext(colony, null, 'kid'),
      bioMs((1 / POLICIES.kid.consumptionScale) * MS_PER_DAY),
    );
    expect(colony.hardship.short[LACK_HUNGER]).toBeCloseTo(0, 9);
    expect(colony.stores.amount('sugar')).toBeCloseTo(0, 9);
  });

  it('notes thirst only where water is its own to take', () => {
    const colony = colonyWith(100, 100);
    // With the weather's drinking rule in the game, thirst is not this rule's to say.
    colony.hardship.short[LACK_THIRST] = 0.4;
    new Metabolism(['sugar', 'protein']).apply(ruleContext(colony), bioMs(MS_PER_DAY));
    expect(colony.hardship.short[LACK_THIRST]).toBeCloseTo(0.4, 6);
    // On its own it takes water too: the store is empty.
    new Metabolism().apply(ruleContext(colony), bioMs(MS_PER_DAY));
    expect(colony.hardship.short[LACK_THIRST]).toBe(1);
  });

  it('writes the last step’s share over the one before, and leaves it without time', () => {
    const use = dailyUse(colonyWith(0, 0));
    const colony = colonyWith(0, 100);
    const context = ruleContext(colony);
    const rule = new Metabolism(['sugar', 'protein']);
    rule.apply(context, bioMs(MS_PER_DAY));
    expect(colony.hardship.short[LACK_HUNGER]).toBe(1);
    rule.apply(context, bioMs(0));
    expect(colony.hardship.short[LACK_HUNGER]).toBe(1);
    colony.stores.deposit('sugar', mg(use.sugar * 10));
    rule.apply(context, bioMs(MS_PER_DAY));
    expect(colony.hardship.short[LACK_HUNGER]).toBe(0);
  });

  it('touches only the notes: the clocks are Privation’s to move', () => {
    const colony = colonyWith(0, 0);
    new Metabolism().apply(ruleContext(colony), bioMs(30 * MS_PER_DAY));
    expect([...colony.hardship.days]).toEqual([0, 0, 0]);
    expect(colony.population.size).toBe(testColony().population.size);
  });

  it('feeds the resting reserve less, at the same rate whatever the step (M2-07g)', () => {
    const working = colonyWith(100, 100);
    const resting = colonyWith(100, 100);
    resting.restingWorkers = 4;
    applyInSteps(new Metabolism(), ruleContext(working), bioMs(MS_PER_DAY), 1);
    applyInSteps(new Metabolism(), ruleContext(resting), bioMs(MS_PER_DAY), 24);
    const saved = 4 * SPECIES.dailyNeed('worker', 'sugar') * (1 - SPECIES.restingAppetite);
    expect(resting.stores.amount('sugar') - working.stores.amount('sugar')).toBeCloseTo(saved, 9);
  });
});
