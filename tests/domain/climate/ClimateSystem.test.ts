import { MOISTURE_BALANCE, WEATHER_BALANCE } from '@content/balance/weather';
import type { Moisture } from '@domain/climate/Moisture';
import type { Weather } from '@domain/climate/Weather';
import { StateHasher } from '@domain/core/StateHasher';
import { bioMs, epochMs, MS_PER_DAY, MS_PER_HOUR, simMs } from '@domain/core/units';
import type { SimState } from '@domain/sim/SimState';
import type { SystemContext } from '@domain/sim/SimSystem';
import { describe, expect, it } from 'vitest';
import { climateSystem, gameMoistureRules, newWeather } from '../../support/climateFixtures';
import { createState, RecordingSink } from '../../support/testSimulation';

const T0 = 1_800_000_123_456;

/** A garden whose climate runs at the garden times the test asks for. */
function garden(seed = 42, airC = 20) {
  const rules = gameMoistureRules();
  const system = climateSystem(seed, rules, { airAt: () => airC });
  const weather = newWeather();
  const moisture = rules.fresh();
  const state: SimState = { ...createState(seed), weather, moisture };
  const sink = new RecordingSink();
  const context: SystemContext = {
    state,
    events: sink,
    tick: 0,
    simMs: simMs(0),
    bioMs: bioMs(0),
    wallMs: epochMs(0),
    dtSim: simMs(0),
    dtBio: bioMs(0),
  };
  const at = (t: number) => {
    state.clock.advance(simMs(20), 1, epochMs(t));
    system.update(context);
  };
  return { weather, moisture, sink, at };
}

function hash(weather: Weather, moisture: Moisture): number {
  return new StateHasher().add(weather).add(moisture).digest();
}

describe('ClimateSystem', () => {
  it('starts the weather with the hour it is in, and the moisture with the slot', () => {
    const { weather, moisture, sink, at } = garden();
    at(T0);
    expect(weather.slot).toBe(Math.floor(T0 / WEATHER_BALANCE.slotMs));
    expect(moisture.lastSlot).toBe(Math.floor(T0 / MOISTURE_BALANCE.slotMs) - 1);
    expect(sink.events.filter((e) => e.type === 'WeatherChanged')).toEqual([]);
  });

  it('gives the same weather and soil live, in one long step and across a gap', () => {
    const end = T0 + 2 * MS_PER_DAY;
    const live = garden();
    for (let t = T0; t < end; t += 20_000) live.at(t);
    live.at(end);

    const long = garden();
    long.at(T0);
    long.at(end);

    const gap = garden();
    for (let t = T0; t < T0 + 6 * MS_PER_HOUR; t += 60_000) gap.at(t);
    gap.at(end - 5 * MS_PER_HOUR);
    for (let t = end - 5 * MS_PER_HOUR; t < end; t += 37_000) gap.at(t);
    gap.at(end);

    expect(long.weather.save()).toEqual(live.weather.save());
    expect(gap.weather.save()).toEqual(live.weather.save());
    expect(hash(long.weather, long.moisture)).toBe(hash(live.weather, live.moisture));
    expect(hash(gap.weather, gap.moisture)).toBe(hash(live.weather, live.moisture));
  });

  it('says when the weather turns', () => {
    const { weather, sink, at } = garden(7);
    for (let t = T0; t < T0 + 6 * MS_PER_DAY; t += 10 * 60_000) at(t);
    const changes = sink.events.filter((e) => e.type === 'WeatherChanged');
    expect(changes.length).toBeGreaterThan(2);
    const last = changes.at(-1);
    expect(last?.type === 'WeatherChanged' && last.kind).toBe(weather.kind);
    for (const change of changes) {
      if (change.type === 'WeatherChanged') expect(change.kind).not.toBe(change.from);
    }
  });

  it('works through only the latest days after a long absence', () => {
    const { weather, moisture, at } = garden();
    at(T0);
    const later = T0 + 30 * MS_PER_DAY;
    at(later);
    expect(weather.slot).toBe(Math.floor(later / WEATHER_BALANCE.slotMs));
    expect(moisture.lastSlot).toBe(Math.floor(later / MOISTURE_BALANCE.slotMs) - 1);
    // The weather's history starts afresh at the backlog's first hour.
    expect(weather.save().history.length).toBeLessThanOrEqual(WEATHER_BALANCE.backlogSlots);
  });

  it('keeps a held weather, and its hour, in the soil too', () => {
    const { weather, moisture, at } = garden();
    at(T0);
    weather.force('rain', T0);
    for (let t = T0; t < T0 + 4 * MS_PER_HOUR; t += 60_000) at(t);
    expect(weather.kind).toBe('rain');
    let sum = 0;
    for (const v of moisture.surface.values) sum += v;
    expect(sum / moisture.surface.values.length).toBeGreaterThan(0.6);
  });

  it('piles snow up while it snows, keeps it in the frost and melts it in a thaw (M4-01b)', () => {
    const hours = (n: number) => T0 + n * MS_PER_HOUR;
    const cold = garden(42, -4);
    cold.at(T0);
    cold.weather.force('snow', T0);
    for (let t = T0; t <= hours(4); t += 60_000) cold.at(t);
    const fallen = cold.moisture.snowMm;
    expect(fallen).toBeGreaterThan(25);
    expect(fallen).toBeLessThan(40);
    cold.weather.force('overcast', hours(4));
    for (let t = hours(4); t <= hours(28); t += 60_000) cold.at(t);
    expect(cold.moisture.snowMm).toBe(fallen);

    const thaw = garden(42, 5);
    thaw.at(T0);
    thaw.weather.force('snow', T0);
    for (let t = T0; t <= hours(4); t += 60_000) thaw.at(t);
    thaw.weather.force('overcast', hours(4));
    thaw.at(hours(10));
    expect(thaw.moisture.snowMm).toBe(0);
  });

  it('lays the same snow live and in one long step', () => {
    const run = (stepMs: number) => {
      const g = garden(7, -2);
      g.at(T0);
      g.weather.force('snow', T0);
      for (let t = T0 + stepMs; t <= T0 + 6 * MS_PER_HOUR; t += stepMs) g.at(t);
      return g.moisture.snowMm;
    };
    expect(run(6 * MS_PER_HOUR)).toBe(run(20_000));
  });
});
