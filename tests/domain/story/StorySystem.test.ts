import { STORY_BALANCE } from '@content/balance/story';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { newStorm, Storm } from '@domain/climate/Storm';
import { bioMs, epochMs, MS_PER_DAY, MS_PER_MINUTE, simMs } from '@domain/core/units';
import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import type { SimState } from '@domain/sim/SimState';
import { Story, type StoryTurn } from '@domain/story/Story';
import { StorySystem } from '@domain/story/StorySystem';
import type { Season } from '@domain/time/Season';
import { describe, expect, it } from 'vitest';
import { newWeather } from '../../support/climateFixtures';
import { testColony } from '../../support/colonyFixtures';
import { POLICIES } from '../../support/ruleFixtures';
import { createState, RecordingSink } from '../../support/testSimulation';

const DAY0 = 20_000;
const HOUR = WEATHER_BALANCE.slotMs;
const DAYS = {
  dayOf: (ms: number) => Math.floor(ms / MS_PER_DAY),
  minuteOfDay: (ms: number) => (ms % MS_PER_DAY) / MS_PER_MINUTE,
};

/** A storyteller over a colony; `run` lives through days in steps of `stepMs`. */
function tell(
  options: {
    seed?: number;
    mode?: DifficultyId;
    season?: Season;
    workers?: number;
    feasts?: boolean;
  } = {},
) {
  const { seed = 5, mode = 'normal', season = 'summer', workers = 60 } = options;
  const system = new StorySystem({
    seed,
    days: DAYS,
    seasons: { seasonAt: () => season },
    difficulty: POLICIES[mode],
    balance: STORY_BALANCE,
    hourMs: HOUR,
    awayStepMs: 5_000,
    feast: { fall: () => options.feasts ?? false },
  });
  const state: SimState = {
    ...createState(seed),
    weather: newWeather(),
    colony: testColony(1, 1, workers),
    story: new Story(),
  };
  const sink = new RecordingSink();
  const turns: { readonly day: number; readonly turn: StoryTurn }[] = [];
  const at = (now: number, dt = 1_000) => {
    state.clock.restore({ tick: 1, simMs: 0, bioMs: 0, wallMs: 0, worldMs: now });
    const before = state.story?.nextDay;
    system.update({
      ...{ state, events: sink, tick: 1, simMs: simMs(0), bioMs: bioMs(0) },
      ...{ wallMs: epochMs(0), dtSim: simMs(dt), dtBio: bioMs(0) },
    });
    const next = state.story?.nextDay;
    if (before != null && next !== before) {
      turns.push({ day: DAYS.dayOf(now), turn: state.story?.last ?? 'quiet' });
    }
    // The weather would pour it; here it simply passes.
    const storm = state.weather?.storm;
    if (storm && now > (storm.toSlot + 1) * HOUR) storm.over = true;
  };
  const run = (days: number, stepMs = 10 * MS_PER_MINUTE, dt = 1_000) => {
    for (let t = DAY0 * MS_PER_DAY; t < (DAY0 + days) * MS_PER_DAY; t += stepMs) at(t, dt);
    return turns;
  };
  return { state, sink, turns, at, run };
}

const storms = (turns: readonly { turn: StoryTurn }[]) =>
  turns.filter(({ turn }) => turn === 'cloudburst').length;

describe('StorySystem', () => {
  it('tells something every two or three garden days, the first not at once', () => {
    const turns = tell().run(120);
    let last = DAY0;
    for (const { day } of turns) {
      expect(day - last).toBeGreaterThanOrEqual(2);
      expect(day - last).toBeLessThanOrEqual(3);
      last = day;
    }
    expect(turns.length).toBeGreaterThanOrEqual(39);
  });

  it('foretells a cloudburst one to two hours ahead, by day', () => {
    const run = tell();
    run.run(60);
    const omens = run.sink.events.filter(({ type }) => type === 'CloudburstComing');
    expect(omens.length).toBeGreaterThan(5);
    for (const omen of omens) {
      if (omen.type !== 'CloudburstComing') continue;
      const hour = DAYS.minuteOfDay(omen.startsAt) / 60;
      expect(hour).toBeGreaterThanOrEqual(9);
      expect(hour).toBeLessThanOrEqual(22);
    }
    const one = tell();
    for (let t = DAY0 * MS_PER_DAY; !one.state.weather?.storm; t += MS_PER_MINUTE) one.at(t);
    const ahead = (one.state.weather.storm.fromSlot * HOUR - one.state.clock.worldMs) / HOUR;
    expect(ahead).toBeGreaterThan(1 - 1 / 60);
    expect(ahead).toBeLessThanOrEqual(2);
  });

  it('plans the same whatever the steps are', () => {
    const live = tell({ seed: 9 }).run(60, MS_PER_MINUTE);
    const long = tell({ seed: 9 }).run(60, 30 * MS_PER_MINUTE);
    expect(long).toEqual(live);
  });

  it('never brings two bad events in a row in kid mode', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const turns = tell({ seed, mode: 'kid' }).run(120);
      for (let k = 1; k < turns.length; k++) {
        const pair = [turns[k - 1]?.turn, turns[k]?.turn];
        expect(pair).not.toEqual(['cloudburst', 'cloudburst']);
      }
    }
    // Normal mode may.
    const normal = tell({ seed: 3 }).run(200);
    expect(
      normal.some(({ turn }, k) => k > 0 && turn === 'cloudburst' && normal[k - 1]?.turn === turn),
    ).toBe(true);
  });

  it('follows the season and the mode, and spares a tiny colony', () => {
    const count = (options: Parameters<typeof tell>[0]) => {
      let sum = 0;
      for (let seed = 1; seed <= 10; seed++) sum += storms(tell({ ...options, seed }).run(100));
      return sum;
    };
    const normal = count({});
    expect(count({ season: 'winter' })).toBe(0);
    expect(count({ workers: STORY_BALANCE.cloudburst.minWorkers - 1 })).toBe(0);
    expect(count({ mode: 'kid' })).toBeLessThan(normal);
    expect(count({ mode: 'realistic' })).toBeGreaterThan(normal);
  });

  it('brings a feast whenever it is not a cloudburst', () => {
    const turns = tell({ feasts: true }).run(120);
    expect(storms(turns)).toBeGreaterThan(5);
    expect(turns.length - storms(turns)).toBeGreaterThan(5);
    expect(turns.some(({ turn }) => turn === 'quiet')).toBe(false);
  });

  it('never gives a weak colony a second trouble at a time', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const turns = tell({ seed, workers: 25 }).run(120);
      for (let k = 1; k < turns.length; k++) {
        const pair = [turns[k - 1]?.turn, turns[k]?.turn];
        expect(pair).not.toEqual(['cloudburst', 'cloudburst']);
      }
    }
  });

  it('is mild when nobody is there to answer it, planned away or left before it came', () => {
    const away = tell();
    away.run(20, 10 * MS_PER_MINUTE, 60_000);
    expect(away.state.weather?.storm?.mild).toBe(true);
    const left = tell();
    const now = DAY0 * MS_PER_DAY;
    const { weather } = left.state;
    if (weather) weather.storm = new Storm(newStorm(now / HOUR + 2, now / HOUR + 3, false));
    left.at(now);
    expect(weather?.storm?.mild).toBe(false);
    left.at(now + 60_000, 60_000);
    expect(weather?.storm?.mild).toBe(true);
  });
});
