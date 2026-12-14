import { NEEDS_BALANCE } from '@content/balance/needs';
import { MOISTURE_BALANCE, WATER_BALANCE } from '@content/balance/weather';
import type { WeatherKind } from '@domain/climate/Weather';
import { Colony } from '@domain/colony/Colony';
import { LACK_HUNGER, LACK_THIRST } from '@domain/colony/Hardship';
import { Stores } from '@domain/colony/Stores';
import { bioMs, MS_PER_DAY, mg } from '@domain/core/units';
import { Hydration, type HydrationBalance } from '@domain/rules/Hydration';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import {
  applyInSteps,
  POLICIES,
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

describe('Hydration and the difficulty (M2-03)', () => {
  const scale = POLICIES.kid.consumptionScale;

  /** A kid-mode context in `weather`, the nest's soil at `nestMoisture`. */
  function kid(colony: Colony, weather: WeatherKind | null, nestMoisture = 0): TestRuleContext {
    const made = context(colony, weather, nestMoisture);
    made.difficulty = POLICIES.kid;
    return made;
  }

  it('uses the difficulty’s share of the water: half in kid mode, in every weather', () => {
    for (const weather of ['clear', 'drought', 'heat'] as const) {
      const colony = colonyWith(20);
      new Hydration(BALANCE).apply(kid(colony, weather, dry), bioMs(MS_PER_DAY));
      expect(20 - days(colony)).toBeCloseTo(WATER_BALANCE.useFactor[weather] * scale, 9);
    }
    const noGarden = colonyWith(20);
    new Hydration(BALANCE).apply(kid(noGarden, null), bioMs(MS_PER_DAY));
    expect(20 - days(noGarden)).toBeCloseTo(scale, 9);
  });

  it('takes as much from the soil as in any mode: the soil gives what it gives', () => {
    const colony = colonyWith(10);
    new Hydration(BALANCE).apply(kid(colony, 'clear', moist), bioMs(MS_PER_DAY));
    expect(days(colony)).toBeCloseTo(10 + WATER_BALANCE.soilIntake - scale, 9);
  });

  it('uses the real amount in realistic mode', () => {
    const colony = colonyWith(20);
    const made = context(colony, 'clear', dry);
    made.difficulty = POLICIES.realistic;
    new Hydration(BALANCE).apply(made, bioMs(MS_PER_DAY));
    expect(20 - days(colony)).toBeCloseTo(1, 9);
  });
});

describe('Hydration’s note of the colony’s thirst (M2-03)', () => {
  const short = (colony: Colony) => colony.hardship.short[LACK_THIRST];

  it('notes no thirst while the store or the soil covers the use', () => {
    const stocked = colonyWith(5);
    stocked.hardship.short[LACK_THIRST] = 0.9;
    new Hydration(BALANCE).apply(context(stocked, 'heat', dry), bioMs(MS_PER_DAY));
    expect(short(stocked)).toBe(0);
    // An empty store in moist soil: the soil gives more than the colony uses.
    const empty = colonyWith(0);
    empty.hardship.short[LACK_THIRST] = 0.9;
    new Hydration(BALANCE).apply(context(empty, 'clear', moist), bioMs(MS_PER_DAY));
    expect(short(empty)).toBe(0);
    expect(days(empty)).toBeGreaterThan(0);
  });

  it('notes an empty store in dry soil as thirst, whatever the weather', () => {
    for (const weather of ['clear', 'rain', 'heat', null] as const) {
      const colony = colonyWith(0);
      new Hydration(BALANCE).apply(context(colony, weather, dry), bioMs(MS_PER_DAY));
      expect(short(colony)).toBeCloseTo(1, 12);
    }
  });

  it('notes the unmet share of the step’s use when the store runs out part way', () => {
    const colony = colonyWith(1);
    new Hydration(BALANCE).apply(context(colony, 'clear', dry), bioMs(4 * MS_PER_DAY));
    expect(short(colony)).toBeCloseTo(0.75, 9);
    expect(colony.stores.amount('water')).toBe(0);
    // In the heat the same store covers less of the step.
    const hot = colonyWith(1);
    new Hydration(BALANCE).apply(context(hot, 'heat', dry), bioMs(4 * MS_PER_DAY));
    expect(short(hot)).toBeCloseTo(1 - 1 / (4 * WATER_BALANCE.useFactor.heat), 9);
  });

  it('counts what the soil gives against the thirst', () => {
    // Soil a little moist: it gives a fifth of what it can, less than a hot day's use.
    const moisture = dry + (moist - dry) / 5;
    const fromSoil = WATER_BALANCE.soilIntake / 5;
    const use = WATER_BALANCE.useFactor.heat;
    expect(fromSoil).toBeLessThan(use);
    const colony = colonyWith(0);
    new Hydration(BALANCE).apply(context(colony, 'heat', moisture), bioMs(MS_PER_DAY));
    expect(short(colony)).toBeCloseTo((use - fromSoil) / use, 9);
  });

  it('measures the thirst against the difficulty’s use', () => {
    // Half a day's real water: all a kid-mode colony needs for a day.
    const colony = colonyWith(POLICIES.kid.consumptionScale);
    const made = context(colony, null);
    made.difficulty = POLICIES.kid;
    new Hydration(BALANCE).apply(made, bioMs(MS_PER_DAY));
    expect(short(colony)).toBeCloseTo(0, 9);
    new Hydration(BALANCE).apply(made, bioMs(MS_PER_DAY));
    expect(short(colony)).toBeCloseTo(1, 9);
  });

  it('clears the note once water is back, and leaves it without time', () => {
    const colony = colonyWith(0);
    const rule = new Hydration(BALANCE);
    const made = context(colony, 'clear', dry);
    rule.apply(made, bioMs(MS_PER_DAY));
    expect(short(colony)).toBeCloseTo(1, 12);
    rule.apply(made, bioMs(0));
    expect(short(colony)).toBeCloseTo(1, 12);
    colony.stores.deposit('water', mg(SPECIES.colonyNeed(colony.population, 'water') * 3));
    rule.apply(made, bioMs(MS_PER_DAY));
    expect(short(colony)).toBe(0);
  });

  it('says nothing of hunger, and moves no clock', () => {
    const colony = colonyWith(0);
    colony.hardship.short[LACK_HUNGER] = 0.3;
    new Hydration(BALANCE).apply(context(colony, 'heat', dry), bioMs(30 * MS_PER_DAY));
    expect(colony.hardship.short[LACK_HUNGER]).toBeCloseTo(0.3, 6);
    expect([...colony.hardship.days]).toEqual([0, 0, 0]);
  });
});
