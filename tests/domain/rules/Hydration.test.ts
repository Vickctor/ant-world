import { NEEDS_BALANCE } from '@content/balance/needs';
import { MOISTURE_BALANCE, WATER_BALANCE } from '@content/balance/weather';
import type { WeatherKind } from '@domain/climate/Weather';
import { Colony } from '@domain/colony/Colony';
import { Stores } from '@domain/colony/Stores';
import { bioMs, MS_PER_DAY } from '@domain/core/units';
import { Hydration, type HydrationBalance } from '@domain/rules/Hydration';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import {
  applyInSteps,
  ruleContext,
  SPECIES,
  type TestRuleContext,
} from '../../support/ruleFixtures';

const BALANCE: HydrationBalance = {
  ...WATER_BALANCE,
  chambers: MOISTURE_BALANCE.chambers,
  fullBioDays: NEEDS_BALANCE.fullBioDays,
};
const { dry, moist } = MOISTURE_BALANCE.chambers;

/** The starting colony with `days` of its water use in store. */
function colonyWith(days: number): Colony {
  const { population } = testColony();
  const water = SPECIES.colonyNeed(population, 'water') * days;
  return new Colony(population, new Stores({ sugar: 0, protein: 0, water }));
}

function context(colony: Colony, weather: WeatherKind | null, nestMoisture = 0): TestRuleContext {
  return ruleContext(
    colony,
    weather === null
      ? null
      : { weather, nestMoisture, broodMoisture: nestMoisture, zoneMoisture: new Float64Array(0) },
  );
}

function days(colony: Colony): number {
  return colony.stores.amount('water') / SPECIES.colonyNeed(colony.population, 'water');
}

describe('Hydration', () => {
  it('uses a day’s water a day in dry soil, more in a dry spell and most in the heat', () => {
    const used = (weather: WeatherKind) => {
      const colony = colonyWith(20);
      new Hydration(BALANCE).apply(context(colony, weather, dry), bioMs(MS_PER_DAY));
      return 20 - days(colony);
    };
    expect(used('clear')).toBeCloseTo(1, 9);
    expect(used('drought')).toBeCloseTo(WATER_BALANCE.useFactor.drought, 9);
    expect(used('heat')).toBeCloseTo(WATER_BALANCE.useFactor.heat, 9);
    expect(used('heat')).toBeGreaterThan(used('drought'));
  });

  it('takes water in from moist soil, up to a full meter and no further', () => {
    const colony = colonyWith(30);
    const rule = new Hydration(BALANCE);
    rule.apply(context(colony, 'clear', moist), bioMs(MS_PER_DAY));
    expect(days(colony)).toBeCloseTo(30 + WATER_BALANCE.soilIntake - 1, 9);
    rule.apply(context(colony, 'clear', 1), bioMs(100 * MS_PER_DAY));
    expect(days(colony)).toBeCloseTo(NEEDS_BALANCE.fullBioDays, 9);
    // A store fuller than the meter (rain drops) is not cut back by the soil.
    const full = colonyWith(50);
    rule.apply(context(full, 'clear', moist), bioMs(MS_PER_DAY));
    expect(days(full)).toBeCloseTo(50, 9);
  });

  it('half moist soil covers part of the use', () => {
    const colony = colonyWith(10);
    const half = (dry + moist) / 2;
    new Hydration(BALANCE).apply(context(colony, 'clear', half), bioMs(MS_PER_DAY));
    expect(days(colony)).toBeCloseTo(10 - (1 - WATER_BALANCE.soilIntake / 2), 9);
  });

  it('without a garden only uses, and stops at empty', () => {
    const colony = colonyWith(2);
    new Hydration(BALANCE).apply(context(colony, null), bioMs(5 * MS_PER_DAY));
    expect(colony.stores.amount('water')).toBe(0);
  });

  it('gives the same store in one step as in many, across the full and empty marks', () => {
    for (const [start, weather, soil] of [
      [39, 'clear', moist],
      [3, 'heat', dry],
      [20, 'drought', (dry + moist) / 2],
    ] as const) {
      const one = colonyWith(start);
      const many = colonyWith(start);
      const rule = new Hydration(BALANCE);
      rule.apply(context(one, weather, soil), bioMs(10 * MS_PER_DAY));
      applyInSteps(rule, context(many, weather, soil), bioMs(10 * MS_PER_DAY), 300);
      expect(days(many)).toBeCloseTo(days(one), 9);
    }
  });

  it('refuses chambers that are moist below their dry mark', () => {
    expect(() => new Hydration({ ...BALANCE, chambers: { dry: 0.5, moist: 0.4 } })).toThrow(
      RangeError,
    );
  });
});
