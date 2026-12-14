import { NEEDS_BALANCE } from '@content/balance/needs';
import { WASTE_BALANCE } from '@content/balance/waste';
import { Colony } from '@domain/colony/Colony';
import { Stores } from '@domain/colony/Stores';
import { bioMs, MS_PER_DAY } from '@domain/core/units';
import { Spoilage } from '@domain/rules/Spoilage';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { applyInSteps, ruleContext, SPECIES } from '../../support/ruleFixtures';

const BALANCE = { ...WASTE_BALANCE.spoilage, fullBioDays: NEEDS_BALANCE.fullBioDays };
const FULL = NEEDS_BALANCE.fullBioDays;

/** The starting colony with `days` of its sugar and protein use in store. */
function colonyWith(days: number): Colony {
  const { population } = testColony();
  return new Colony(
    population,
    new Stores({
      sugar: SPECIES.colonyNeed(population, 'sugar') * days,
      protein: SPECIES.colonyNeed(population, 'protein') * days,
      water: 0,
    }),
  );
}

const daysOf = (colony: Colony, resource: 'sugar' | 'protein') =>
  colony.stores.amount(resource) / SPECIES.colonyNeed(colony.population, resource);

describe('Spoilage', () => {
  it('lets half the protein above a full meter rot in its half-life, into waste', () => {
    const colony = colonyWith(FULL + 20);
    const before = colony.stores.amount('protein');
    new Spoilage(BALANCE).apply(ruleContext(colony), bioMs(BALANCE.halfLifeBioDays * MS_PER_DAY));
    expect(daysOf(colony, 'protein')).toBeCloseTo(FULL + 10, 9);
    const spoiled = before - colony.stores.amount('protein');
    expect(colony.waste.nestMg).toBeCloseTo(spoiled * BALANCE.wastePerMg, 12);
    // Sugar keeps.
    expect(daysOf(colony, 'sugar')).toBeCloseTo(FULL + 20, 9);
  });

  it('leaves a store at or below a full meter alone', () => {
    const full = colonyWith(FULL);
    const low = colonyWith(5);
    const rule = new Spoilage(BALANCE);
    rule.apply(ruleContext(full), bioMs(10 * MS_PER_DAY));
    rule.apply(ruleContext(low), bioMs(10 * MS_PER_DAY));
    expect(daysOf(full, 'protein')).toBeCloseTo(FULL, 9);
    expect(daysOf(low, 'protein')).toBeCloseTo(5, 9);
    expect(full.waste.nestMg).toBe(0);
    expect(low.waste.nestMg).toBe(0);
  });

  it('gives the same in one long step as in many short ones', () => {
    const once = colonyWith(FULL + 30);
    const often = colonyWith(FULL + 30);
    const total = bioMs(3 * MS_PER_DAY);
    new Spoilage(BALANCE).apply(ruleContext(once), total);
    applyInSteps(new Spoilage(BALANCE), ruleContext(often), total, 300);
    expect(often.stores.amount('protein')).toBeCloseTo(once.stores.amount('protein'), 9);
    expect(often.waste.nestMg).toBeCloseTo(once.waste.nestMg, 9);
  });

  it('refuses a balance it cannot use', () => {
    expect(() => new Spoilage({ ...BALANCE, halfLifeBioDays: 0 })).toThrow(RangeError);
    expect(() => new Spoilage({ ...BALANCE, wastePerMg: -1 })).toThrow(RangeError);
  });
});
