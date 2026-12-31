import { LIZARD_BALANCE, TOAD_BALANCE } from '@content/balance/bigAnimals';
import { AmbushWatch } from '@domain/ambush/Ambush';
import { SitterHabit } from '@domain/ambush/SitterHabit';
import type { WeatherKind } from '@domain/climate/Weather';
import { MS_PER_DAY, MS_PER_HOUR, MS_PER_MINUTE } from '@domain/core/units';
import type { SimState } from '@domain/sim/SimState';
import type { Season } from '@domain/time/Season';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';

const DAY0 = 20_000 * MS_PER_DAY;
const STEP_MS = 5 * MS_PER_MINUTE;

interface Options {
  readonly kind?: 'toad' | 'lizard';
  readonly season?: Season;
  readonly workers?: number;
  readonly airC?: number;
  readonly weather?: (hour: number) => WeatherKind;
}

function setup(options: Options = {}) {
  const { kind = 'toad', season = 'summer', workers = 200, airC = 20 } = options;
  const kindIn = (hour: number) => options.weather?.(hour) ?? 'clear';
  const watch = new AmbushWatch();
  const clock = { worldMs: DAY0 };
  const weather = {
    get kind() {
      return kindIn(Math.floor(clock.worldMs / MS_PER_HOUR));
    },
    kindIn,
  };
  const state = { clock, weather, colony: testColony(1, 1, workers) } as unknown as SimState;
  const habit = new SitterHabit(kind, {
    seed: 7,
    days: {
      dayOf: (ms: number) => Math.floor(ms / MS_PER_DAY),
      minuteOfDay: (ms: number) => (ms % MS_PER_DAY) / MS_PER_MINUTE,
    } as never,
    seasons: { seasonAt: () => season, airAt: () => airC } as never,
    places: { find: () => ({ x: 120, z: 40 }) },
    balance: kind === 'toad' ? TOAD_BALANCE : LIZARD_BALANCE,
  });
  /** The minutes of the day it came at, over so many days. */
  const comings = (days: number): number[] => {
    const minutes: number[] = [];
    for (; clock.worldMs < DAY0 + days * MS_PER_DAY; clock.worldMs += STEP_MS) {
      if (habit.isDue(state, watch)) minutes.push((clock.worldMs % MS_PER_DAY) / MS_PER_MINUTE);
    }
    return minutes;
  };
  return { habit, state, watch, clock, comings };
}

/** It rains every day at noon. */
const NOON_RAIN = (hour: number): WeatherKind => (hour % 24 === 12 ? 'rain' : 'clear');

describe('SitterHabit (MV-05)', () => {
  it('brings the toad now and then, on evenings after rain', () => {
    const minutes = setup({ weather: NOON_RAIN }).comings(60);
    expect(minutes.length).toBeGreaterThan(5);
    expect(minutes.length).toBeLessThan(50);
    for (const minute of minutes) {
      expect(minute).toBeGreaterThanOrEqual(TOAD_BALANCE.hoursMin[0]);
      expect(minute).toBeLessThan(TOAD_BALANCE.hoursMin[1]);
    }
  });

  it.each<Options & { readonly name: string }>([
    { name: 'after days without rain' },
    { name: 'in winter', season: 'winter', weather: NOON_RAIN },
    { name: 'in the cold', airC: 3, weather: NOON_RAIN },
    { name: 'to a small colony', workers: 20, weather: NOON_RAIN },
  ])('keeps the toad away $name', ({ name: _name, ...options }) => {
    expect(setup(options).comings(60)).toEqual([]);
  });

  it('brings the lizard on clear mornings only', () => {
    const minutes = setup({ kind: 'lizard' }).comings(60);
    expect(minutes.length).toBeGreaterThan(3);
    for (const minute of minutes) expect(minute).toBeLessThan(LIZARD_BALANCE.hoursMin[1]);
    expect(setup({ kind: 'lizard', weather: () => 'overcast' }).comings(60)).toEqual([]);
  });

  it('comes in sight, sits still at first, and stays its time', () => {
    const { habit, state, watch, clock } = setup();
    const toad = habit.come(state, watch);
    expect(toad).toMatchObject({ kind: 'toad', x: 120, z: 40, known: true, caught: 0 });
    expect(toad?.readyAt).toBe(clock.worldMs + TOAD_BALANCE.graceMs);
    const stays = (toad?.until ?? 0) - clock.worldMs;
    expect(stays).toBeGreaterThanOrEqual(TOAD_BALANCE.staysMs[0]);
    expect(stays).toBeLessThanOrEqual(TOAD_BALANCE.staysMs[1]);
  });

  it('goes when the weather is no longer its own, the toad not for rain', () => {
    const rain = () => 'rain' as const;
    const toad = setup({ weather: rain });
    const lizard = setup({ kind: 'lizard', weather: rain });
    expect(toad.habit.hasToGo(toad.state)).toBe(false);
    expect(lizard.habit.hasToGo(lizard.state)).toBe(true);
    const winter = setup({ season: 'winter' });
    expect(winter.habit.hasToGo(winter.state)).toBe(true);
  });
});
