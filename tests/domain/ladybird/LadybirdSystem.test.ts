import { LADYBIRD_BALANCE } from '@content/balance/ladybird';
import { bioMs, epochMs, MS_PER_DAY, MS_PER_HOUR, MS_PER_MINUTE, simMs } from '@domain/core/units';
import { LadybirdSystem } from '@domain/ladybird/LadybirdSystem';
import { LadybirdWatch } from '@domain/ladybird/LadybirdWatch';
import { parseLadybirds } from '@domain/ladybird/parseSavedLadybirds';
import type { SimState } from '@domain/sim/SimState';
import type { Season } from '@domain/time/Season';
import { describe, expect, it } from 'vitest';
import { createState, RecordingSink } from '../../support/testSimulation';

const DAY0 = 20_000 * MS_PER_DAY;
const DAYS = {
  dayOf: (ms: number) => Math.floor(ms / MS_PER_DAY),
  minuteOfDay: (ms: number) => (ms % MS_PER_DAY) / MS_PER_MINUTE,
};
const PLANTS = [
  { x: 100, z: 0 },
  { x: 0, z: 200 },
];

interface Options {
  readonly season?: Season;
  readonly rain?: boolean;
  readonly count?: number;
  readonly known?: boolean;
  /** So many ants in a squad at the first plant. */
  readonly squad?: number;
}

function setup(options: Options = {}) {
  const { season = 'summer', count = 60, known = true } = options;
  const colony = {
    ...{ plant: 0, count, known },
    give(n: number) {
      this.count -= n;
    },
  };
  let touched = 0;
  const aphids = {
    colonies: [colony],
    byPlant: (plant: number) => (plant === 0 ? colony : null),
    touch: () => touched++,
  };
  const ladybirds = new LadybirdWatch();
  const weather = { kindIn: () => (options.rain ? 'rain' : 'clear') };
  const ants = Array.from({ length: options.squad ?? 0 }, (_, k) => k + 1);
  const squad = { order: { ...PLANTS[0], prey: null, item: null }, ants, size: ants.length };
  const squads = { list: ants.length ? [squad] : [], guards: null, isHurt: () => false };
  const labor = {
    agents: { count: ants.length, ids: ants, ants: [], indexOf: (id: number) => id - 1 },
    moves: {
      region: ants.map(() => 0),
      position: (_: number, out: Float32Array) => out.set([100, 0, 0]),
    },
  };
  const state = {
    ...{ ...createState(5), ladybirds, aphids, weather, squads, labor },
  } as unknown as SimState;
  const system = new LadybirdSystem({
    ...{ seed: 5, days: DAYS, seasons: { seasonAt: () => season }, plants: PLANTS },
    ...{ balance: LADYBIRD_BALANCE, awayStepMs: 5_000 },
  });
  const sink = new RecordingSink();
  let now = DAY0;
  const step = (dt = 1_000) => {
    now += dt;
    state.clock.restore({ tick: 1, simMs: 0, bioMs: 0, wallMs: 0, worldMs: now });
    system.update({
      ...{ state, events: sink, tick: 1, simMs: simMs(0), bioMs: bioMs(0) },
      ...{ wallMs: epochMs(0), dtSim: simMs(dt), dtBio: bioMs(0) },
    });
  };
  const run = (ms: number, dt = 1_000) => {
    const end = now + ms;
    while (now < end) step(Math.min(dt, end - now));
  };
  const call = () => {
    step();
    return system.call(state, ladybirds, sink);
  };
  const told = (type: string) => sink.events.filter((event) => event.type === type);
  return { ladybirds, colony, run, call, told, touched: () => touched };
}

describe('LadybirdSystem (MV-04)', () => {
  it('comes now and then by day', () => {
    const { run, told, colony } = setup({ count: 5_000 });
    run(6 * MS_PER_DAY, MS_PER_MINUTE);
    const visits = told('LadybirdCame').length;
    expect(visits).toBeGreaterThanOrEqual(3);
    expect(visits).toBeLessThanOrEqual(14);
    expect(colony.count).toBeLessThan(5_000);
  });

  it.each([
    { name: 'in winter', season: 'winter' as Season },
    { name: 'in the rain', rain: true },
    { name: 'to a few aphids', count: 10 },
    { name: 'to aphids the colony does not know', known: false },
  ])('does not come $name', ({ name: _name, ...options }) => {
    const { run, told } = setup(options);
    run(6 * MS_PER_DAY, MS_PER_MINUTE);
    expect(told('LadybirdCame')).toHaveLength(0);
  });

  it('eats one aphid after the other, then flies on', () => {
    const { ladybirds, colony, call, run, told, touched } = setup();
    expect(call()).toBe(true);
    run(10 * MS_PER_MINUTE);
    expect(ladybirds.guest?.eaten).toBe(2);
    expect(colony.count).toBe(58);
    expect(touched()).toBeGreaterThan(0);
    run(90 * MS_PER_MINUTE);
    expect(ladybirds.guest).toBeNull();
    const [left] = told('LadybirdLeft') as unknown as { eaten: number; driven: boolean }[];
    expect(left?.driven).toBe(false);
    expect(left?.eaten).toBe(60 - colony.count);
  });

  it('always leaves some of them', () => {
    const { colony, call, run } = setup({ count: 20 });
    call();
    run(2 * MS_PER_HOUR);
    expect(colony.count).toBeGreaterThanOrEqual(LADYBIRD_BALANCE.leaves);
  });

  it('is driven off by three of a squad by the plant, not by two', () => {
    const few = setup({ squad: 2 });
    few.call();
    few.run(5 * MS_PER_MINUTE);
    expect(few.ladybirds.guest).not.toBeNull();
    const enough = setup({ squad: 3 });
    enough.call();
    enough.run(2_000);
    expect(enough.told('LadybirdLeft')).toMatchObject([{ driven: true, eaten: 0 }]);
    expect(enough.colony.count).toBe(60);
  });

  it('takes the same in long steps as in short ones', () => {
    const eaten = [1, 7, 45, 6 * 60].map((minutes) => {
      const { colony, run, told } = setup({ count: 5_000 });
      run(4 * MS_PER_DAY, minutes * MS_PER_MINUTE);
      return [told('LadybirdCame').length, colony.count];
    });
    for (const life of eaten) expect(life).toEqual(eaten[0]);
  });

  it('comes back from a save as it was', () => {
    const { ladybirds, call, run } = setup();
    call();
    run(10 * MS_PER_MINUTE);
    const saved = parseLadybirds(JSON.parse(JSON.stringify(ladybirds.data())));
    expect(saved).toEqual(ladybirds.data());
    expect(parseLadybirds(null)).toBeNull();
    expect(() => parseLadybirds({ slot: 1, nextId: 0, guest: null })).toThrow();
  });
});
