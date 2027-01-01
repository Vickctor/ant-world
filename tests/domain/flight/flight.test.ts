import { FLIGHT_BALANCE as BALANCE } from '@content/balance/flight';
import { bioMs, epochMs, MS_PER_DAY, MS_PER_MINUTE, simMs } from '@domain/core/units';
import { AlateSystem } from '@domain/flight/AlateSystem';
import { flightCommandHandlers } from '@domain/flight/flightCommandHandlers';
import { FlightSky } from '@domain/flight/flightDay';
import { flightNeeds } from '@domain/flight/flightNeeds';
import { NO_FLIGHT, NuptialFlight } from '@domain/flight/NuptialFlight';
import { parseFlight } from '@domain/flight/parseSavedFlight';
import { SwarmSystem } from '@domain/flight/SwarmSystem';
import type { SimState } from '@domain/sim/SimState';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { createState, RecordingSink } from '../../support/testSimulation';

const HOUR = 60 * MS_PER_MINUTE;
/** Noon of a day; the year is of 365 such days from 0. */
const noon = (day: number) => day * MS_PER_DAY + 12 * HOUR;
const SPRING = 90;
const SUMMER = 200;
const PLENTY_MS = BALANCE.needs.plenty.hours * HOUR;

interface Setup {
  readonly day?: number;
  readonly workers?: number;
  /** The colony's year: one more than its winters. */
  readonly year?: number;
  readonly mode?: 'kid' | 'normal' | 'realistic';
  /** Both meters, and how many guards stand by. */
  readonly stores?: number;
  readonly guards?: number;
  readonly spider?: boolean;
  readonly rainAhead?: boolean;
  readonly rained?: boolean;
  readonly weather?: string;
  readonly airC?: number;
  readonly ready?: boolean;
}

/** A colony that has all it needs, unless asked otherwise. */
function setup(asked: Setup = {}) {
  const { day = SPRING, workers = 120, mode = 'normal', stores = 90, guards = 0 } = asked;
  const colony = testColony(1, 1, workers);
  const flight = new NuptialFlight();
  const sent = { order: { x: 0, z: 0, prey: null }, size: guards, ants: [] };
  const weather = {
    kind: asked.weather ?? 'clear',
    ...{ slot: 100, burstAhead: false },
    lastSlotOf: () => ((asked.rained ?? true) ? 90 : -1),
  };
  const base = createState(3);
  const state = {
    ...{ ...base, colony, flight, weather, labor: null, prey: null },
    config: { ...base.config, difficulty: mode },
    squads: { list: guards > 0 ? [sent] : [], guards: null },
    season: {
      yearDay: (ms: number) => Math.floor(ms / MS_PER_DAY) % 365,
      minuteOfDay: (ms: number) => (ms % MS_PER_DAY) / MS_PER_MINUTE,
      airAt: () => asked.airC ?? 24,
    },
    zones: { list: [{ purpose: 'brood' }, { purpose: 'brood' }, { purpose: 'store' }] },
    temporary: { seal: { shut: false } },
    year: { data: { year: asked.year ?? 2 } },
  } as unknown as SimState;
  colony.projects.done = () => true;
  const setTime = (worldMs: number, bio = 400 * MS_PER_DAY) =>
    state.clock.restore({ tick: 1, simMs: 0, bioMs: bio, wallMs: 0, worldMs });
  setTime(noon(day));
  const level = { now: stores };
  const sink = new RecordingSink();
  const watch = { rainAhead: () => asked.rainAhead ?? false, spiderNear: () => !!asked.spider };
  const sky = new FlightSky(BALANCE, watch, HOUR);
  const spiders: number[] = [];
  const swarm = new SwarmSystem({
    ...{ balance: BALANCE, door: { x: 0, z: 0 }, sky, watch, awayStepMs: 5_000 },
    callSpider: () => spiders.push(1),
  });
  const alates = new AlateSystem({
    ...{ needs: { levelOf: () => level.now } as never, balance: BALANCE, paceOf: () => 1 },
  });
  const run = (system: AlateSystem | SwarmSystem, atMs: number, dt = 1_000, bioDays = 0) => {
    setTime(atMs);
    system.update({
      ...{ state, events: sink, tick: 1, simMs: simMs(0), bioMs: bioMs(0) },
      ...{ wallMs: epochMs(0), dtSim: simMs(dt), dtBio: bioMs(bioDays * MS_PER_DAY) },
    });
  };
  if (asked.ready) flight.alates = { queens: 20, males: 30, grown: 1 };
  const told = (type: string) => sink.events.filter((event) => event.type === type);
  /** The whole flight, in steps of `dt` (away steps stand for the squads' whole strength). */
  const fly = (dt = 10 * MS_PER_MINUTE) => {
    const from = noon(day);
    setTime(from);
    swarm.begin(state, sink);
    for (let ms = dt; ms <= 10 * MS_PER_MINUTE; ms += dt) run(swarm, from + ms, 10_000);
    return flight.results.at(-1);
  };
  return { state, colony, flight, level, sky, swarm, alates, run, told, fly, spiders, sink };
}

describe('what the colony needs', () => {
  it('is met by a big, settled colony after a lasting plenty', () => {
    const { state, alates, run, flight } = setup();
    run(alates, noon(SPRING));
    expect(flightNeeds(state, BALANCE)).toMatchObject({
      workers: { met: true, count: 120, goal: BALANCE.needs.workers.normal },
      queen: { met: true },
      plenty: { met: false, hours: 0 },
      nursery: { met: true, chambers: 2, missing: [] },
    });
    run(alates, noon(SPRING) + PLENTY_MS - HOUR);
    expect(flight.alates).toBeNull();
    run(alates, noon(SPRING) + PLENTY_MS);
    expect(flight.alates).toEqual({ queens: 7, males: 11, grown: 0 });
  });

  it('starts counting the plenty again after a lack', () => {
    const { alates, run, flight, level } = setup();
    run(alates, noon(SPRING));
    level.now = BALANCE.needs.plenty.level - 5;
    run(alates, noon(SPRING) + HOUR);
    expect(flight.plentySince).toBeNull();
    level.now = 90;
    run(alates, noon(SPRING) + 2 * HOUR);
    run(alates, noon(SPRING) + PLENTY_MS + HOUR);
    expect(flight.alates).toBeNull();
  });

  it.each<[string, Setup]>([
    ['too few workers', { workers: 60 }],
    ['no winter lived through yet', { year: 1 }],
    ['not when it is too late for them to grow up', { day: BALANCE.rearing.toDay }],
    ['not in winter', { day: 20 }],
  ])('raises none: %s', (_name, asked) => {
    const { alates, run, flight } = setup(asked);
    const from = noon(asked.day ?? SPRING);
    run(alates, from);
    run(alates, from + 20 * HOUR);
    expect(flight.alates).toBeNull();
  });

  it('needs no winter in kid mode', () => {
    const { alates, run, flight } = setup({ year: 1, mode: 'kid' });
    run(alates, noon(SPRING));
    run(alates, noon(SPRING) + PLENTY_MS);
    expect(flight.alates).not.toBeNull();
  });

  it('raises none when the player does not want any, or the colony has flown this year', () => {
    for (const flown of [false, true]) {
      const { alates, run, flight, fly, state } = setup({ ready: flown });
      if (flown) fly();
      else flight.wanted = false;
      run(alates, noon(SPRING));
      run(alates, noon(SPRING) + 20 * HOUR);
      expect(state.flight?.alates).toBeNull();
    }
  });
});

describe('raising winged ants', () => {
  it('feeds them till they have wings, and slower when there is not enough', () => {
    const grown = (sugar: number) => {
      const { alates, run, flight, colony } = setup();
      flight.alates = { queens: 10, males: 15, grown: 0 };
      colony.stores.withdraw('sugar', colony.stores.amount('sugar'));
      colony.stores.withdraw('protein', colony.stores.amount('protein'));
      colony.stores.deposit('sugar', sugar as never);
      colony.stores.deposit('protein', sugar as never);
      run(alates, noon(SPRING), 1_000, 30);
      return flight.alates?.grown ?? 0;
    };
    expect(grown(100)).toBeCloseTo(30 / BALANCE.growDays);
    expect(grown(5)).toBeGreaterThan(0);
    expect(grown(5)).toBeLessThan(0.3);
    expect(grown(0)).toBe(0);
  });

  it('tells when they have grown up, and when the year went to waste', () => {
    const { alates, run, flight, told } = setup();
    flight.alates = { queens: 10, males: 15, grown: 0.99 };
    run(alates, noon(170), 1_000, 5);
    expect(told('AlatesGrown')).toHaveLength(1);
    expect(flight.ready).toBe(true);
    run(alates, noon(BALANCE.flying.toDay), 1_000, 1);
    expect(flight.alates).toBeNull();
    expect(told('AlatesGone')).toEqual([{ type: 'AlatesGone', count: 25 }]);
  });
});

describe('the day', () => {
  it('counts the good signs', () => {
    const count = (asked: Setup) => {
      const { sky, state } = setup({ day: SUMMER, ready: true, ...asked });
      return sky.dayNow(state).count;
    };
    expect(count({})).toBe(3);
    expect(count({ airC: 15 })).toBe(2);
    expect(count({ airC: 15, rained: false })).toBe(1);
    expect(count({ airC: 15, rained: false, rainAhead: true })).toBe(0);
  });

  it('tells why they cannot fly', () => {
    const stop = (asked: Setup) => {
      const { sky, state } = setup({ day: SUMMER, ready: true, ...asked });
      return sky.dayNow(state).stop;
    };
    expect(stop({})).toBeNull();
    expect(stop({ ready: false })).toBe('none');
    expect(stop({ day: SPRING })).toBe('season');
    expect(stop({ weather: 'rain' })).toBe('rain');
    const { sky, state } = setup({ day: SUMMER, ready: true });
    state.clock.restore({ ...state.clock.state(), worldMs: noon(SUMMER) + 11 * HOUR });
    expect(sky.dayNow(state).stop).toBe('night');
  });
});

describe('the flight', () => {
  const flown = (asked: Setup, dt?: number) => {
    const result = setup({ day: SUMMER, ready: true, ...asked }).fly(dt);
    if (!result) throw new Error('The flight has not ended');
    return result;
  };

  it('has three stars on a good day under guard, fewer without', () => {
    expect(flown({ guards: 10 }).stars).toBe(3);
    expect(flown({ guards: 0 }).stars).toBeLessThan(3);
    expect(flown({ guards: 0, spider: true, rained: false, airC: 10 }).stars).toBe(1);
  });

  it('accounts for every queen, and at least one gets away', () => {
    for (const asked of [{}, { spider: true, rained: false, airC: 10, rainAhead: true }]) {
      const { queens, queensAway, lostAir, lostGround } = flown(asked);
      expect(queensAway + lostAir + lostGround).toBe(queens);
      expect(queensAway).toBeGreaterThanOrEqual(1);
    }
  });

  it('comes to the same in one long step as in short ones', () => {
    expect(flown({ guards: 4 }, MS_PER_MINUTE / 2)).toEqual(flown({ guards: 4 }));
  });

  it('draws the spider while the player watches, never in kid mode', () => {
    const spiders = (mode: 'kid' | 'normal', dt: number) => {
      const game = setup({ day: SUMMER, ready: true, mode });
      game.swarm.begin(game.state, game.sink);
      for (let k = 1; k <= 10; k++) game.run(game.swarm, noon(SUMMER) + k * MS_PER_MINUTE, dt);
      return game.spiders.length;
    };
    expect(spiders('normal', 1_000)).toBe(1);
    expect(spiders('normal', 10_000)).toBe(0);
    expect(spiders('kid', 1_000)).toBe(0);
  });
});

describe('the player’s commands', () => {
  it('start the flight only when it may start', () => {
    const { state, swarm, sky, sink } = setup({ day: SUMMER, ready: true });
    const { StartFlight } = flightCommandHandlers(swarm, sky, BALANCE);
    const command = { type: 'StartFlight' } as const;
    expect(StartFlight.validate(state, command)).toBeNull();
    StartFlight.apply(state, command, sink);
    expect(state.flight?.swarm).not.toBeNull();
    expect(StartFlight.validate(state, command)).toBe('not-found');
    const spring = setup({ day: SPRING, ready: true });
    expect(StartFlight.validate(spring.state, command)).toBe('locked');
  });
});

describe('the save', () => {
  it('keeps the flight under way and those over', () => {
    const { flight, fly } = setup({ day: SUMMER, ready: true });
    fly();
    expect(parseFlight(JSON.parse(JSON.stringify(flight.data())))).toEqual(flight.data());
    flight.alates = { queens: 3, males: 4, grown: 1 };
    flight.swarm = { since: 5, minutes: 2, signs: 3, ground: 0.8, away: 0.1, lost: 0.1 };
    const saved = parseFlight(JSON.parse(JSON.stringify(flight.data())));
    expect(new NuptialFlight(saved ?? undefined).data()).toEqual(flight.data());
  });

  it('refuses what cannot be', () => {
    expect(() => parseFlight({ ...NO_FLIGHT, seen: 1 })).toThrow('seen');
    const swarm = { since: 1, minutes: 1, signs: 3, ground: 1, away: 0, lost: 0 };
    expect(() => parseFlight({ ...NO_FLIGHT, swarm })).toThrow('winged');
  });
});
