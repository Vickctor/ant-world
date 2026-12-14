import { DAY_BALANCE } from '@content/balance/day';
import { NEEDS_BALANCE } from '@content/balance/needs';
import { bioMs, epochMs, mg, simMs } from '@domain/core/units';
import type { ColonyLabor } from '@domain/labor/ColonyLabor';
import type { SimState } from '@domain/sim/SimState';
import type { SystemContext } from '@domain/sim/SimSystem';
import { FixedOffsetCalendar } from '@domain/time/Calendar';
import { DayCycle } from '@domain/time/DayCycle';
import { DaySystem } from '@domain/time/DaySystem';
import { describe, expect, it } from 'vitest';
import { newWeather } from '../../support/climateFixtures';
import { testColony } from '../../support/colonyFixtures';
import { SPECIES } from '../../support/ruleFixtures';
import { createState, RecordingSink } from '../../support/testSimulation';

const MS_PER_HOUR = 3_600_000;
/** 21 June 2027, half past three in the morning (UTC): dew, the sun just up. */
const DAWN = Date.UTC(2027, 5, 21, 3, 30);
const NOON = Date.UTC(2027, 5, 21, 12);

/** A garden with `outside` ants in it and the water store at `water` mg. */
function garden(outside: number, water: number) {
  const colony = testColony();
  colony.stores.withdraw('water', colony.stores.amount('water'));
  colony.stores.deposit('water', mg(water));
  const day = new DayCycle(null, DAY_BALANCE);
  const weather = newWeather();
  const labor = { countIn: (region: number) => (region === 0 ? outside : 0) } as ColonyLabor;
  const state: SimState = { ...createState(1), colony, weather, day, labor };
  weather.enter(Math.floor(DAWN / MS_PER_HOUR), 'clear', DAWN);
  const system = new DaySystem(
    new FixedOffsetCalendar(),
    DAY_BALANCE,
    SPECIES,
    NEEDS_BALANCE.fullBioDays,
  );
  const run = (at: number, dtMs: number) => {
    state.clock.advance(simMs(20), 1, epochMs(at));
    const context: SystemContext = {
      state,
      events: new RecordingSink(),
      tick: 0,
      simMs: simMs(0),
      bioMs: bioMs(0),
      wallMs: epochMs(at),
      dtSim: simMs(dtMs),
      dtBio: bioMs(dtMs),
    };
    system.update(context);
  };
  return { colony, day, run, water: () => colony.stores.amount('water') };
}

describe('DaySystem', () => {
  it('works the day out from the garden’s clock', () => {
    const g = garden(0, 0);
    g.run(DAWN, 1_000);
    expect(g.day.dew).toBe(1);
    g.run(NOON, 1_000);
    expect(g.day.phase).toBe('day');
    expect(g.day.dew).toBe(0);
  });

  it('lets the ants outside drink the dew: a crop’s worth an hour each', () => {
    const g = garden(4, 0);
    g.run(DAWN, MS_PER_HOUR);
    expect(g.water()).toBeCloseTo(4 * DAY_BALANCE.dew.mgPerAntHour, 9);
    // Nobody outside, or no dew: nothing.
    const inside = garden(0, 0);
    inside.run(DAWN, MS_PER_HOUR);
    expect(inside.water()).toBe(0);
    const noon = garden(4, 0);
    noon.run(NOON, MS_PER_HOUR);
    expect(noon.water()).toBe(0);
  });

  it('does not depend on the step: an hour at once or second by second', () => {
    const once = garden(3, 0);
    once.run(DAWN, MS_PER_HOUR);
    const steps = garden(3, 0);
    for (let s = 0; s < 3_600; s++) steps.run(DAWN, 1_000);
    expect(steps.water()).toBeCloseTo(once.water(), 9);
  });

  it('fills the store up to a full meter, no more', () => {
    const colony = testColony();
    const full = SPECIES.colonyNeed(colony.population, 'water') * NEEDS_BALANCE.fullBioDays;
    const g = garden(40, full - 0.1);
    g.run(DAWN, MS_PER_HOUR);
    expect(g.water()).toBeCloseTo(full, 9);
    g.run(DAWN, MS_PER_HOUR);
    expect(g.water()).toBeCloseTo(full, 9);
  });
});
