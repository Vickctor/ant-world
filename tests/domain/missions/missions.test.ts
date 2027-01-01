import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { FOOD_BALANCE } from '@content/balance/food';
import { MISSION_BALANCE, MISSION_BOOK } from '@content/missions/missionBook';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { SeededRng } from '@domain/core/SeededRng';
import { bioMs, epochMs, simMs } from '@domain/core/units';
import { Guards, NO_GUARD } from '@domain/guard/Guards';
import { ENTRANCE_POST, type Post } from '@domain/guard/Post';
import {
  MISSION_IDS,
  MISSION_KINDS,
  type MissionDefinition,
  type MissionId,
  rewardOf,
} from '@domain/missions/Mission';
import { MissionCounter } from '@domain/missions/MissionCounter';
import { MissionDealer } from '@domain/missions/MissionDealer';
import { MissionLog, NO_MISSIONS } from '@domain/missions/MissionLog';
import { MissionSystem } from '@domain/missions/MissionSystem';
import { missionCommandHandlers } from '@domain/missions/missionCommandHandlers';
import { ColonyProjects, NO_PROJECTS } from '@domain/projects/ColonyProjects';
import { openLevels, UPGRADE_IDS } from '@domain/projects/Upgrade';
import type { EventTap } from '@domain/sim/EventTap';
import type { SimState } from '@domain/sim/SimState';
import { NOTHING_CARRIED } from '@domain/squad/Squad';
import { Squads } from '@domain/squad/Squads';
import type { FoodSpawner } from '@domain/world/FoodSpawner';
import { describe, expect, it } from 'vitest';
import { at, noteState } from '../../support/noteFixtures';
import { RecordingSink } from '../../support/testSimulation';

const BOOK: readonly MissionDefinition[] = MISSION_BOOK;
const MINUTE = 60_000;
const START = 1_000 * 60 * MINUTE;
const PASS: EventTap = { through: (_state, inner) => inner };

function setup(workers = 40) {
  const log = new MissionLog(NO_MISSIONS, MISSION_BALANCE.remembered);
  const state: SimState = { ...noteState({ workers }), missions: log, squads: new Squads([]) };
  at(state, START);
  const dealer = new MissionDealer(BOOK);
  const system = new MissionSystem({
    dealer,
    balance: MISSION_BALANCE,
    spawner: { drop: () => null } as unknown as FoodSpawner,
    foodSlotMs: FOOD_BALANCE.slotMs,
    plants: [],
  });
  const events = new RecordingSink();
  const look = (minute: number) => {
    at(state, START + minute * MINUTE);
    const zero = { tick: 0, simMs: simMs(0), bioMs: bioMs(0), wallMs: epochMs(0) };
    system.update({ state, events, ...zero, dtSim: simMs(0), dtBio: bioMs(0) });
  };
  const counter = new MissionCounter(dealer, PASS);
  const tell = (event: DomainEvent) => counter.through(state, events).emit(event);
  return { log, state, dealer, system, events, look, tell };
}

const hunted = (
  over: Partial<Extract<DomainEvent, { type: 'InsectFought' }>> = {},
): DomainEvent => ({
  type: 'InsectFought',
  prey: 'caterpillar',
  outcome: 'killed',
  lost: 0,
  ...over,
});

const guard = (slot: number, ant: number) => ({
  ...{ slot, x: 0, z: 0, radiusMm: 30, item: null, prey: null, awake: false },
  ...{
    sent: 1,
    attacking: false,
    waitedMs: 0,
    leader: null,
    ants: [ant],
    loads: 0,
    carried: NOTHING_CARRIED,
  },
});

describe('the mission book', () => {
  it('has every mission once, at least three of each kind', () => {
    expect(BOOK.map(({ id }) => id)).toEqual([...MISSION_IDS]);
    for (const kind of MISSION_KINDS) {
      expect(BOOK.filter((entry) => entry.kind === kind).length).toBeGreaterThanOrEqual(3);
    }
  });

  it('gives food instead of points once no upgrade is left for them', () => {
    const haul = BOOK.find(({ id }) => id === 'haulLoads') as MissionDefinition;
    expect(rewardOf(haul, new ColonyProjects(), MISSION_BALANCE)).toEqual(haul.reward);
    const levels = { ...NO_PROJECTS.levels };
    for (const id of UPGRADE_IDS) levels[id] = openLevels(id) - 1;
    const almost = new ColonyProjects({ ...NO_PROJECTS, levels });
    expect(rewardOf(haul, almost, MISSION_BALANCE)).toEqual(haul.reward);
    // M5-04: once every level open so far is made.
    for (const id of UPGRADE_IDS) levels[id] = openLevels(id);
    const made = new ColonyProjects({ ...NO_PROJECTS, levels });
    expect(rewardOf(haul, made, MISSION_BALANCE)).toEqual({ give: 'food', food: 'bilberry' });
  });
});

describe('MissionDealer', () => {
  it('opens one of each kind, only what the colony can take on', () => {
    const { log, look, dealer } = setup();
    look(0);
    const kinds = log.slots.map(({ id }) => id && dealer.definition(id).kind);
    expect(kinds).toEqual([...MISSION_KINDS]);
    const small = setup(3);
    small.look(0);
    expect(small.log.slots.map(({ id }) => id)).toEqual([null, null, null]);
  });

  it('does not give the one last done there again, while there is another', () => {
    const { log, state, dealer } = setup();
    log.open(0, 'killTwo');
    log.finish(0, START, START);
    for (let seed = 0; seed < 30; seed++) {
      expect(dealer.draw(state, log, 0, new SeededRng(seed))).not.toBe('killTwo');
    }
  });
});

describe('MissionCounter', () => {
  const cases: readonly [MissionId, DomainEvent, number][] = [
    ['killCaterpillar', hunted(), 1],
    ['killCaterpillar', hunted({ prey: 'beetle' }), 0],
    ['killCaterpillar', hunted({ outcome: 'torn' }), 0],
    ['killBeetle', hunted({ prey: 'beetle' }), 1],
    ['killBeetle', hunted({ prey: 'carabus' }), 1],
    ['killBeetle', hunted({ prey: 'nymph' }), 0],
    ['killTwo', hunted({ prey: 'nymph', lost: 2 }), 1],
    ['cleanKill', hunted({ lost: 1 }), 0],
    ['cleanKill', hunted(), 1],
    ['driveLarva', hunted({ prey: 'larva', outcome: 'drivenOff' }), 1],
    ['driveLarva', hunted({ prey: 'larva', outcome: 'escaped' }), 0],
    // Told once for each squad on it: only the insect's own end counts.
    ['killTwo', { type: 'HuntEnded', slot: 1, prey: 'nymph', outcome: 'killed', lost: 0 }, 0],
    ['driveSpider', hunted({ prey: 'spider' }), 1],
    ['driveSpider', { type: 'SpiderLeft', caught: 1, killed: true, driven: true }, 1],
    ['driveSpider', { type: 'SpiderLeft', caught: 0, killed: true, driven: false }, 0],
    ['safeVisit', { type: 'SpiderLeft', caught: 0, killed: true, driven: true }, 1],
    // Nobody was caught by luck: the player did nothing for it.
    ['safeVisit', { type: 'SpiderLeft', caught: 0, killed: true, driven: false }, 0],
    ['safeVisit', { type: 'SpiderLeft', caught: 1, killed: true, driven: true }, 0],
    // Each bite as it is taken (M5-02g); a squad's end no longer counts.
    ['haulLoads', { type: 'SquadTook', slot: 1 }, 1],
    ['haulLoads', { type: 'SquadEnded', slot: 1, reason: 'done', loads: 9 }, 0],
  ];

  it.each(cases)('%s: %o counts %i', (id, event, count) => {
    const { log, tell, events } = setup();
    log.open(0, id);
    tell(event);
    expect(log.slots[0]?.count).toBe(count);
    expect(events.events).toEqual([event]);
  });
});

describe('the spider that goes away empty', () => {
  it('counts when the alarm kept everyone home', () => {
    const { log, state, tell } = setup();
    log.open(2, 'safeVisit');
    state.temporary?.alarm(START + MINUTE);
    tell({ type: 'SpiderLeft', caught: 1, killed: true, driven: false });
    expect(log.slots[2]?.count).toBe(0);
    tell({ type: 'SpiderLeft', caught: 0, killed: true, driven: false });
    expect(log.slots[2]?.count).toBe(1);
  });
});

describe('the spider kept off for a while', () => {
  it('counts though the alarm ran out before it left, and is forgotten with it', () => {
    const { log, state, look, tell } = setup();
    log.open(2, 'safeVisit');
    let here = [{ kind: 'spider' }];
    Object.assign(state, {
      prey: {
        get items() {
          return here;
        },
      },
    });
    state.temporary?.alarm(START + 60 * MINUTE);
    look(1);
    state.temporary?.alarm(null);
    look(61);
    tell({ type: 'SpiderLeft', caught: 0, killed: true, driven: false });
    expect(log.slots[2]?.count).toBe(1);

    log.open(2, 'safeVisit');
    state.temporary?.alarm(START + 90 * MINUTE);
    look(62);
    state.temporary?.alarm(null);
    here = [];
    look(63);
    // The next one meets nobody on their guard: luck.
    tell({ type: 'SpiderLeft', caught: 0, killed: true, driven: false });
    expect(log.slots[2]?.count).toBe(0);
  });
});

describe('MissionSystem', () => {
  it('times the guards of a marked post too, but not those of the entrance', () => {
    const { log, state, look } = setup();
    const guards = new Guards(NO_GUARD, DIRECTIVES_BALANCE.guards);
    Object.assign(state, { squads: new Squads([], [], guards) });
    log.open(1, 'longGuard');
    guards.mark(ENTRANCE_POST, 0, 0);
    guards.post(2, guards.bySlot(ENTRANCE_POST) as Post);
    look(0);
    expect(log.slots[1]?.since).toBeNull();
    guards.mark(1, 80, 40);
    look(1);
    // Nobody stands there yet.
    expect(log.slots[1]?.since).toBeNull();
    guards.post(2, guards.bySlot(1) as Post);
    look(2);
    look(21);
    expect(log.slots[1]?.count).toBe(19);
    look(22);
    expect(log.recent.map(({ id }) => id)).toEqual(['longGuard']);
  });

  it('gives a point, and half a garden hour later another mission', () => {
    const { log, look, tell } = setup();
    log.open(1, 'haulLoads');
    for (let k = 0; k < 15; k++) tell({ type: 'SquadTook', slot: 1 });
    look(1);
    expect(log).toMatchObject({ points: 1, done: 1, unseen: 1 });
    expect(log.recent).toEqual([{ id: 'haulLoads', worldMs: START + MINUTE }]);
    look(30);
    expect(log.slots[1]?.id).toBeNull();
    look(31);
    expect(log.slots[1]?.id).not.toBeNull();
  });

  it('times a guard on end: one long step and many short ones agree', () => {
    for (const steps of [[20], [1, 2, 7, 15, 19, 20]]) {
      const { log, state, look } = setup();
      log.open(1, 'longGuard');
      look(0);
      expect(log.slots[1]?.since).toBeNull();
      state.squads?.form(guard(1, 2));
      look(0);
      for (const minute of steps) look(minute);
      expect(log.points).toBe(1);
    }
  });

  it('stops the time while the squad is gone, and goes on from there', () => {
    const { log, state, look } = setup();
    log.open(1, 'twoSquads');
    state.squads?.form(guard(1, 2));
    state.squads?.form(guard(2, 3));
    look(0);
    look(9);
    expect(log.slots[1]?.count).toBe(9);
    const second = state.squads?.bySlot(2);
    if (second) state.squads?.end(second);
    look(10);
    expect(log.slots[1]).toMatchObject({ count: 9, since: null });
    look(40);
    state.squads?.form(guard(2, 3));
    look(41);
    expect(log.slots[1]?.count).toBe(9);
    look(42);
    expect(log.recent.map(({ id }) => id)).toEqual(['twoSquads']);
  });

  it('counts the marked posts among the two out, but not the entrance’s', () => {
    const { log, state, look } = setup();
    const guards = new Guards(NO_GUARD, DIRECTIVES_BALANCE.guards);
    Object.assign(state, { squads: new Squads([], [], guards) });
    log.open(1, 'twoSquads');
    const man = (slot: number, ant: number, x: number) => {
      guards.mark(slot, x, 0);
      guards.post(ant, guards.bySlot(slot) as Post);
    };
    man(ENTRANCE_POST, 2, 0);
    man(1, 3, 80);
    look(0);
    expect(log.slots[1]?.since).toBeNull();
    man(2, 4, -80);
    look(1);
    look(6);
    expect(log.slots[1]?.count).toBe(5);
    // A squad and a post will do as well.
    guards.remove(2);
    state.squads?.form(guard(1, 5));
    look(11);
    expect(log.recent.map(({ id }) => id)).toEqual(['twoSquads']);
  });

  it('keeps a done mission until there is room for its food', () => {
    const { log, look, tell } = setup();
    log.open(0, 'killCaterpillar');
    tell(hunted());
    look(1);
    expect(log.slots[0]).toMatchObject({ id: 'killCaterpillar', count: 1 });
    expect(log.done).toBe(0);
  });
});

describe('the mission commands', () => {
  const handlers = missionCommandHandlers(new MissionDealer(BOOK), MISSION_BALANCE);

  it('swaps one mission a garden hour, for another of its kind', () => {
    const { log, state, look } = setup();
    look(0);
    const { SwapMission } = handlers;
    const swap = { type: 'SwapMission', slot: 0 } as const;
    const before = log.slots[0]?.id;
    expect(SwapMission.validate(state, swap)).toBeNull();
    SwapMission.apply(state, swap, new RecordingSink());
    expect(log.slots[0]?.id).not.toBe(before);
    look(59);
    expect(SwapMission.validate(state, { ...swap, slot: 1 })).toBe('too-many');
    look(60);
    expect(SwapMission.validate(state, swap)).toBeNull();
    expect(SwapMission.validate(state, { ...swap, slot: 7 })).toBe('invalid-value');
  });

  it('marks the done missions read', () => {
    const { log, state } = setup();
    expect(handlers.SeeMissions.validate(state, { type: 'SeeMissions' })).toBe('no-change');
    log.open(0, 'killTwo');
    log.finish(0, START, START);
    handlers.SeeMissions.apply(state, { type: 'SeeMissions' }, new RecordingSink());
    expect(log.unseen).toBe(0);
    expect(new MissionLog(log.data(), 12).data()).toEqual(log.data());
  });
});
