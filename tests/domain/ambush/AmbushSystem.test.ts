import { AMBUSH_SCARED_MS, ANTLION_BALANCE } from '@content/balance/ambush';
import { DIFFICULTIES } from '@content/balance/difficulty';
import { AmbushWatch } from '@domain/ambush/Ambush';
import { AmbushSystem } from '@domain/ambush/AmbushSystem';
import { AntlionHabit } from '@domain/ambush/AntlionHabit';
import { WaysidePlaces } from '@domain/ambush/LurkPlaces';
import { parseAmbushes } from '@domain/ambush/parseSavedAmbushes';
import type { WeatherKind } from '@domain/climate/Weather';
import { StateHasher } from '@domain/core/StateHasher';
import { bioMs, epochMs, MS_PER_HOUR, MS_PER_MINUTE, simMs } from '@domain/core/units';
import { type DifficultyId, DifficultyPolicy } from '@domain/difficulty/DifficultyPolicy';
import type { SimState } from '@domain/sim/SimState';
import type { Season } from '@domain/time/Season';
import { MarkRegistry } from '@domain/world/MarkRegistry';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { createState, RecordingSink } from '../../support/testSimulation';

const START = 500_000 * MS_PER_HOUR;
const WAY = [0, 0, 100, 0, 200, 0, 300, 0];
const AWAY_STEP_MS = 5_000;

interface Options {
  readonly season?: Season;
  readonly workers?: number;
  readonly mode?: DifficultyId;
  readonly loose?: boolean;
  readonly in?: boolean;
  /** The ants walk under a covered trail's roof. */
  readonly roofed?: boolean;
  /** Whether it rains in hour `n` from the start. */
  readonly rain?: (hour: number) => boolean;
}

function setup(options: Options = {}) {
  const { season = 'summer', workers = 200, mode = 'normal', loose = true } = options;
  const difficulty = new DifficultyPolicy(DIFFICULTIES[mode]);
  const colony = testColony(1, 1, workers);
  const walker = colony.population.agents.find(({ caste }) => caste === 'worker');
  if (!walker) throw new Error('no worker');
  const spot = { x: 9_000, z: 0 };
  const labor = {
    agents: { count: 1, ants: [walker], ids: [walker.id], indexOf: () => 0 },
    moves: {
      region: [0],
      position: (_: number, out: Float32Array) => out.set([spot.x, 0, spot.z]),
    },
  };
  const hurt: number[] = [];
  const squads = {
    ...{ list: [] as object[], guards: null, lose: () => {}, hurt: (id: number) => hurt.push(id) },
    ...{ has: () => false, isHurt: () => false, end: () => {} },
  };
  const ambushes = new AmbushWatch();
  const marks = new MarkRegistry(null);
  const roof = { hides: () => options.roofed ?? false };
  let now = START;
  const kindIn = (hour: number): WeatherKind =>
    options.rain?.(hour - START / MS_PER_HOUR) ? 'rain' : 'clear';
  const weather = {
    get kind() {
      return kindIn(Math.floor(now / MS_PER_HOUR));
    },
    kindIn,
  };
  const state = {
    ...{ ...createState(5), ambushes, marks, trails: roof, colony, labor, squads, weather },
    temporary: { seal: { keepsIn: false } },
  } as unknown as SimState;
  const system = new AmbushSystem({
    ...{ seed: 5, difficulty, scaredMs: AMBUSH_SCARED_MS, awayStepMs: AWAY_STEP_MS },
    shelter: { keepsIn: () => options.in ?? false },
    habits: [
      new AntlionHabit({
        ...{ seed: 5, seasons: { seasonAt: () => season }, balance: ANTLION_BALANCE },
        places: new WaysidePlaces({
          ...{ routes: { ways: () => [WAY] }, isFit: () => loose, balance: ANTLION_BALANCE },
          entrance: { x: 0, z: 0 },
        }),
      }),
    ],
  });
  const sink = new RecordingSink();
  const step = (dt = 1_000) => {
    now += dt;
    state.clock.restore({ tick: 1, simMs: 0, bioMs: 0, wallMs: 0, worldMs: now });
    system.update({
      ...{ state, events: sink, tick: 1, simMs: simMs(0), bioMs: bioMs(0) },
      ...{ wallMs: epochMs(0), dtSim: simMs(dt), dtBio: bioMs(0) },
    });
  };
  const run = (hours: number, dt = 1_000) => {
    const end = now + hours * MS_PER_HOUR;
    while (now < end) step(Math.min(dt, end - now));
  };
  const dig = () => {
    step();
    system.call('antlion', state, sink);
    const [pit] = ambushes.list;
    if (!pit) throw new Error('no pit');
    // As one that came by itself: unknown, its pit still to be dug.
    ambushes.change(pit.id, { known: false, brokenUntil: now + ANTLION_BALANCE.digMs });
    sink.events.length = 0;
    return pit;
  };
  const told = (type: string) => sink.events.filter((event) => event.type === type);
  return { ambushes, colony, marks, spot, hurt, step, run, dig, told, walker };
}

describe('AmbushSystem with antlions (MV-04)', () => {
  it('digs a pit by itself beside a way, clear of the entrance and of the others', () => {
    const { ambushes, run } = setup();
    run(4 * 24, MS_PER_MINUTE);
    expect(ambushes.list.length).toBeGreaterThan(0);
    for (const { x, z } of ambushes.list) {
      expect(Math.hypot(x, z)).toBeGreaterThanOrEqual(ANTLION_BALANCE.clear.entranceMm);
      expect(Math.abs(z)).toBeLessThanOrEqual(ANTLION_BALANCE.asideMm[1]);
    }
    const [one, two] = ambushes.list;
    if (one && two) expect(Math.hypot(one.x - two.x, one.z - two.z)).toBeGreaterThanOrEqual(80);
  });

  it.each([
    { name: 'in winter', season: 'winter' as Season },
    { name: 'for a small colony', workers: 20 },
    { name: 'where the soil is not loose', loose: false },
    { name: 'while it rains', rain: () => true },
  ])('digs none $name', ({ name: _name, ...options }) => {
    const { ambushes, run } = setup(options);
    run(5 * 24, MS_PER_MINUTE);
    expect(ambushes.nextId).toBe(1);
  });

  it('takes three hours to dig, and again after rain', () => {
    const { ambushes, spot, run, dig, told } = setup({ rain: (hour) => hour === 6 });
    const pit = dig();
    Object.assign(spot, { x: pit.x, z: pit.z });
    run(2.9);
    expect(told('AmbushStruck')).toHaveLength(0);
    Object.assign(spot, { x: 9_000 });
    run(4.2);
    expect(ambushes.list[0]?.brokenUntil).toBe(START + 10 * MS_PER_HOUR);
    Object.assign(spot, { x: pit.x });
    run(2.8);
    expect(told('AmbushStruck')).toHaveLength(0);
    run(0.2);
    expect(told('AmbushStruck').length).toBeGreaterThan(0);
  });

  it('is found by an ant that comes near, once', () => {
    const { ambushes, spot, run, dig, told } = setup();
    const pit = dig();
    run(0.1);
    expect(ambushes.list[0]?.known).toBe(false);
    Object.assign(spot, { x: pit.x + 30, z: pit.z });
    run(0.1);
    expect(ambushes.list[0]?.known).toBe(true);
    expect(told('AmbushFound')).toHaveLength(1);
    expect(told('AmbushStruck')).toHaveLength(0);
  });

  it('catches some of those that slip in, and lets the others climb out, up to its most', () => {
    const { ambushes, colony, spot, run, dig, told } = setup();
    const before = colony.workers;
    const pit = dig();
    Object.assign(spot, { x: pit.x, z: pit.z });
    run(60, 5_000);
    const strikes = told('AmbushStruck') as unknown as { caught: boolean; killed: boolean }[];
    const caught = strikes.filter((strike) => strike.caught);
    expect(strikes.length).toBeGreaterThan(caught.length);
    expect(caught.length).toBeLessThanOrEqual(ANTLION_BALANCE.strike.atMost);
    expect(caught.length).toBeGreaterThan(0);
    expect(colony.workers).toBeLessThan(before);
    expect(ambushes.list[0]?.caught).toBe(caught.length);
  });

  it.each([
    { name: 'past an avoid mark on it', markMm: 8, strikes: false },
    { name: 'into the mark', markMm: 11, strikes: true },
    { name: 'under a roof', roofed: true, strikes: false },
  ])('minds the ants that go $name', ({ markMm, roofed = false, strikes }) => {
    const { marks, spot, run, dig, told } = setup({ roofed });
    const pit = dig();
    if (markMm) marks.add('avoid', pit.x, pit.z, markMm);
    // Within its reach all the time.
    Object.assign(spot, { x: pit.x + 10, z: pit.z });
    run(20, 5_000);
    expect(told('AmbushStruck').length > 0).toBe(strikes);
  });

  it('kills nobody in kid mode: the ant goes home frightened', () => {
    const { colony, spot, hurt, run, dig } = setup({ mode: 'kid' });
    const before = colony.workers;
    const pit = dig();
    Object.assign(spot, { x: pit.x, z: pit.z });
    run(40, 5_000);
    expect(colony.workers).toBe(before);
    expect(hurt.length).toBeGreaterThan(0);
  });

  it('takes one ant at most in an absence, and none where the ants stay away', () => {
    const lost = (options: Options, mark = false) => {
      const run = setup(options);
      const before = run.colony.workers;
      const pit = run.dig();
      if (mark) run.marks.add('avoid', pit.x, pit.z, 30);
      run.run(4 * 24, MS_PER_MINUTE);
      return before - run.colony.workers;
    };
    expect(lost({})).toBeLessThanOrEqual(2);
    expect(lost({ in: true })).toBe(0);
    expect(lost({}, true)).toBeLessThanOrEqual(1);
  });

  it('lives the same in an absence, whatever the length of its steps', () => {
    const lives = [1, 5, 30].map((minutes) => {
      const run = setup({ rain: (hour) => hour % 40 === 17 });
      run.run(6 * 24, minutes * MS_PER_MINUTE);
      return run.told('AmbushStruck').length;
    });
    expect(Math.max(...lives) - Math.min(...lives)).toBeLessThanOrEqual(1);
  });

  it('moves on after some days, and says what it caught', () => {
    const { ambushes, run, dig, told } = setup();
    const { id } = dig();
    run(5 * 24 + 1, MS_PER_MINUTE);
    expect(ambushes.list.some((pit) => pit.id === id)).toBe(false);
    expect(told('AmbushGone')[0]).toMatchObject({ id, kind: 'antlion', killed: true });
  });

  it('comes back from a save as it was', () => {
    const { ambushes, dig } = setup();
    dig();
    const back = new AmbushWatch(
      parseAmbushes(JSON.parse(JSON.stringify(ambushes.data()))) as never,
    );
    expect(back.data()).toEqual(ambushes.data());
    const hash = (watch: AmbushWatch) => {
      const hasher = new StateHasher();
      watch.hashInto(hasher);
      return hasher.digest();
    };
    expect(hash(back)).toBe(hash(ambushes));
  });

  it('refuses a broken save', () => {
    const good = setup();
    good.dig();
    const data = JSON.parse(JSON.stringify(good.ambushes.data()));
    data.list[0].kind = 'wolf';
    expect(() => parseAmbushes(data)).toThrow();
    expect(parseAmbushes(null)).toBeNull();
  });
});
