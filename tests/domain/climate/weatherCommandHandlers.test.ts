import type { WeatherKind } from '@domain/climate/Weather';
import { WEATHER_COMMAND_HANDLERS } from '@domain/climate/weatherCommandHandlers';
import { epochMs, simMs } from '@domain/core/units';
import type { SimState } from '@domain/sim/SimState';
import { describe, expect, it } from 'vitest';
import { newWeather } from '../../support/climateFixtures';
import { createState, RecordingSink } from '../../support/testSimulation';

const HOUR = 3_600_000;
const T0 = 1_800_000_000_000;
const { validate, apply } = WEATHER_COMMAND_HANDLERS.DebugSetWeather;

function state(started = true): SimState {
  const weather = newWeather();
  const s: SimState = { ...createState(1), weather };
  s.clock.advance(simMs(20), 1, epochMs(T0));
  if (started) weather.enter(Math.floor(T0 / HOUR), 'clear', T0);
  return s;
}

function command(kind: WeatherKind | null) {
  return { type: 'DebugSetWeather', kind } as const;
}

describe('DebugSetWeather', () => {
  it('holds the weather, and says it turned', () => {
    const s = state();
    const sink = new RecordingSink();
    expect(validate(s, command('rain'))).toBeNull();
    apply(s, command('rain'), sink);
    expect(s.weather).toMatchObject({ kind: 'rain', forced: 'rain', since: T0 });
    expect(sink.events).toEqual([{ type: 'WeatherChanged', kind: 'rain', from: 'clear' }]);
    // Holding it again changes nothing; letting go does, quietly.
    expect(validate(s, command('rain'))).toBe('no-change');
    expect(validate(s, command(null))).toBeNull();
    apply(s, command(null), sink);
    expect(s.weather?.forced).toBeNull();
    expect(sink.events).toHaveLength(1);
  });

  it('refuses an unknown weather, and waits for the garden’s first hour', () => {
    expect(validate(state(), command('hail' as WeatherKind))).toBe('invalid-value');
    expect(validate(state(false), command('rain'))).toBe('no-change');
    expect(validate({ ...state(), weather: null }, command('rain'))).toBe('no-change');
  });
});
