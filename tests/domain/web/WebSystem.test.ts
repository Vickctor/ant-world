import { DIFFICULTIES } from '@content/balance/difficulty';
import { WEB_BALANCE } from '@content/balance/web';
import { bioMs, epochMs, MS_PER_DAY, MS_PER_MINUTE, simMs } from '@domain/core/units';
import { type DifficultyId, DifficultyPolicy } from '@domain/difficulty/DifficultyPolicy';
import type { SimState } from '@domain/sim/SimState';
import { SpiderBite } from '@domain/spider/SpiderBite';
import type { Season } from '@domain/time/Season';
import { alongWay } from '@domain/web/WebRoutes';
import { WebSystem } from '@domain/web/WebSystem';
import { WebWatch } from '@domain/web/WebWatch';
import { MarkRegistry } from '@domain/world/MarkRegistry';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { createState, RecordingSink } from '../../support/testSimulation';

const DAY0 = 20_000;
const HOUR = 60;
const DAYS = {
  dayOf: (ms: number) => Math.floor(ms / MS_PER_DAY),
  minuteOfDay: (ms: number) => (ms % MS_PER_DAY) / MS_PER_MINUTE,
};
const WAY = [0, 0, 100, 0, 200, 0, 300, 0];
const AWAY_MS = 60_000;

function setup(
  options: { season?: Season; workers?: number; mode?: DifficultyId; ways?: number[][] } = {},
) {
  const { season = 'summer', workers = 100, mode = 'normal', ways = [WAY] } = options;
  const difficulty = new DifficultyPolicy(DIFFICULTIES[mode]);
  const spot = { x: 0, z: 0 };
  const colony = testColony(1, 1, workers);
  const walker = colony.population.agents.find(({ caste }) => caste === 'worker');
  if (!walker) throw new Error('no worker');
  const labor = {
    agents: { count: 1, ants: [walker], ids: [walker.id], indexOf: () => 0 },
    moves: {
      region: [0],
      position: (_: number, out: Float32Array) => out.set([spot.x, 0, spot.z]),
    },
  };
  const hurt: number[] = [];
  const list: { order: object; ants: number[]; size: number; slot: number; loads: number }[] = [];
  const squads = {
    ...{ list, guards: null, lose: () => {}, hurt: (id: number) => hurt.push(id) },
    ...{ has: (id: number) => list.some((s) => s.ants.includes(id)), isHurt: () => false },
    end: (squad: (typeof list)[number]) => list.splice(list.indexOf(squad), 1),
  };
  const webs = new WebWatch();
  const marks = new MarkRegistry(null);
  const temporary = { seal: { keepsIn: false } };
  const state = {
    ...{ ...createState(5), webs, marks, colony, labor, squads, temporary },
  } as unknown as SimState;
  const system = new WebSystem({
    ...{ seed: 5, days: DAYS, seasons: { seasonAt: () => season }, difficulty },
    ...{ routes: { ways: () => ways }, bite: new SpiderBite(difficulty, 60_000) },
    ...{ shelter: { keepsIn: () => false } as never, balance: WEB_BALANCE },
    ...{ entrance: { x: 0, z: 0 }, awayStepMs: 5_000 },
  });
  const sink = new RecordingSink();
  let now = DAY0 * MS_PER_DAY;
  const step = (dt = 1_000) => {
    now += dt;
    state.clock.restore({ tick: 1, simMs: 0, bioMs: 0, wallMs: 0, worldMs: now });
    system.update({
      ...{ state, events: sink, tick: 1, simMs: simMs(0), bioMs: bioMs(0) },
      ...{ wallMs: epochMs(0), dtSim: simMs(dt), dtBio: bioMs(0) },
    });
  };
  const run = (minutes: number, dt = 1_000) => {
    for (let t = 0; t < minutes * MS_PER_MINUTE; t += dt) step(dt);
  };
  const spin = () => {
    step();
    system.spin(state, webs, sink);
    if (!webs.web) throw new Error('no web');
    return webs.web;
  };
  const told = (type: string) => sink.events.filter((event) => event.type === type);
  const send = (web: { x: number; z: number }, size: number) =>
    list.push({
      ...{ order: { ...web, prey: null, item: null }, slot: 1, loads: 0, size },
      ants: Array.from({ length: size }, (_, k) => 900 + k),
    });
  return { temporary, webs, colony, marks, squads, spot, hurt, step, run, spin, told, send };
}

describe('WebSystem', () => {
  it('spins a web by day, within the first days, on the way and clear of its ends', () => {
    const { webs, run, told } = setup();
    run(4 * 24 * HOUR, MS_PER_MINUTE);
    const [spun] = told('WebSpun');
    expect(spun).toBeDefined();
    const web = { x: 0, z: 0, ...(spun as object) };
    expect(web.z).toBe(0);
    expect(web.x).toBeGreaterThanOrEqual(120);
    expect(web.x).toBeLessThanOrEqual(210);
    expect(webs.nextId).toBe(2);
  });

  it.each([
    { name: 'in winter', season: 'winter' as Season },
    { name: 'for a small colony', workers: 10 },
    { name: 'where no way is known', ways: [] },
    { name: 'on a short way', ways: [[0, 0, 100, 0]] },
  ])('spins none $name', ({ name: _name, ...options }) => {
    const { run, told } = setup(options);
    run(5 * 24 * HOUR, MS_PER_MINUTE);
    expect(told('WebSpun')).toHaveLength(0);
  });

  it('catches a gatherer in the threads now and then, after a while to act', () => {
    const { colony, webs, spot, spin, run, told } = setup();
    const before = colony.workers;
    Object.assign(spot, { x: spin().x, z: 0 });
    run(9);
    expect(webs.web?.caught).toBe(0);
    run(3);
    expect(webs.web?.caught).toBe(1);
    expect(colony.workers).toBe(before - 1);
    run(20);
    expect(told('SpiderStruck')).toHaveLength(1);
  });

  it('leaves those who walk round it alone', () => {
    const { webs, spot, spin, run } = setup();
    Object.assign(spot, { x: spin().x, z: 25 });
    run(60);
    expect(webs.web?.caught).toBe(0);
  });

  it('only frightens where nobody dies', () => {
    const { colony, spot, hurt, spin, run } = setup({ mode: 'kid' });
    const before = colony.workers;
    Object.assign(spot, { x: spin().x, z: 0 });
    run(12);
    expect(hurt).toHaveLength(1);
    expect(colony.workers).toBe(before);
  });

  it('is torn down by a squad strong enough, and the squad and the mark on it are done', () => {
    const { webs, marks, squads, spin, run, told, send } = setup();
    const web = spin();
    marks.add('avoid', web.x, web.z, 30);
    marks.add('avoid', 400, 400, 30);
    send(web, 8);
    run(9, 60_000);
    expect(webs.web).toBeNull();
    expect(told('WebGone')).toEqual([{ type: 'WebGone', torn: true, caught: 0, killed: true }]);
    expect(squads.list).toHaveLength(0);
    expect(marks.marks.map(({ x }) => x)).toEqual([400]);
    expect(webs.nextDay).toBe(DAY0 + WEB_BALANCE.gapDays.torn);
  });

  it('stands against a few ants', () => {
    const { webs, spin, run, send } = setup();
    send(spin(), 5);
    run(30, 60_000);
    expect(webs.web?.torn).toBe(0);
  });

  it('takes two at most in an absence, and none where a mark leads them round', () => {
    const lost = (marked: boolean) => {
      const { webs, marks, spin, run } = setup();
      const web = spin();
      if (marked) marks.add('avoid', web.x, web.z, 30);
      run(60 * HOUR, AWAY_MS);
      return webs.web?.caught;
    };
    expect(lost(false)).toBe(WEB_BALANCE.awayMost);
    expect(lost(true)).toBe(0);
  });

  it('takes none in an absence with the nest sealed', () => {
    const { webs, temporary, spin, run } = setup();
    spin();
    temporary.seal.keepsIn = true;
    run(60 * HOUR, AWAY_MS);
    expect(webs.web?.caught).toBe(0);
  });

  it('is left after a few days, and the next comes later', () => {
    const { webs, spin, run, told } = setup();
    spin();
    run(3 * 24 * HOUR + 1, AWAY_MS);
    expect(told('WebGone')).toHaveLength(1);
    expect(webs.nextDay).toBeGreaterThan(DAY0 + 3);
  });
});

describe('alongWay', () => {
  it('finds the point at a share of the length', () => {
    expect(alongWay([0, 0, 100, 0, 100, 100], 0.75)).toEqual({ x: 100, z: 50, lengthMm: 200 });
  });
});
