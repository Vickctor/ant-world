import { CHRONICLE_BALANCE } from '@content/balance/chronicle';
import { LACK_HUNGER } from '@domain/colony/Hardship';
import { ChronicleRecorder } from '@domain/journal/ChronicleRecorder';
import { ChronicleScribe } from '@domain/journal/ChronicleScribe';
import { ChronicleSystem } from '@domain/journal/ChronicleSystem';
import type { SimState } from '@domain/sim/SimState';
import type { SystemContext } from '@domain/sim/SimSystem';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { at } from '../../support/noteFixtures';
import { createState, RecordingSink } from '../../support/testSimulation';

const DAY = 86_400_000;
const START = 20_000 * DAY + 10 * 3_600_000;

function chronicled(): { state: SimState; scribe: ChronicleScribe } {
  const state = { ...createState(), colony: testColony() };
  at(state, START);
  const scribe = new ChronicleScribe(
    (worldMs) => Math.floor(worldMs / DAY),
    (id) => (id === 'workers25' ? 'size' : 'brood'),
  );
  return { state, scribe };
}

function run(system: ChronicleSystem, state: SimState): void {
  system.update({ state } as unknown as SystemContext);
}

describe('ChronicleRecorder', () => {
  it('passes every event on, and writes the lines the chronicle tells', () => {
    const { state, scribe } = chronicled();
    const recorder = new ChronicleRecorder(scribe, CHRONICLE_BALANCE.feastFoods);
    const bus = new RecordingSink();
    const sink = recorder.through(state, bus);
    sink.emit({ type: 'StampEarned', id: 'workers25' });
    sink.emit({ type: 'FoodFound', id: 3, kind: 'apple' });
    sink.emit({ type: 'FoodEaten', id: 3, kind: 'apple' });
    sink.emit({ type: 'FoodEaten', id: 4, kind: 'apple' });
    sink.emit({ type: 'FoodEaten', id: 5, kind: 'water' });
    sink.emit({ type: 'AntHatched', antId: 40 });
    expect(bus.events).toHaveLength(6);
    const lines = state.chronicle.log.entries;
    // One feast of a kind a garden day; the stamp's filter comes from its group.
    expect(lines.map((e) => [e.kind, e.category, e.param])).toEqual([
      ['stamp', 'colony', 'workers25'],
      ['feast', 'food', 'apple'],
    ]);
    expect(lines[0]?.worldMs).toBe(START);
    expect(lines[0]?.day).toBe(20_000);
    // The day's counts: rain drops are not food carried home.
    expect(state.chronicle.watch.foods).toBe(2);
    expect(state.chronicle.watch.hatched).toBe(1);
  });

  it('tells of an ant the player knew by its name, and only counts the others', () => {
    const { state, scribe } = chronicled();
    const colony = state.colony;
    const workers = colony?.population.agents.filter((ant) => ant.caste === 'worker') ?? [];
    const [known, other] = workers;
    if (!colony || !known || !other) throw new Error('workers expected');
    known.meet();
    const sink = new ChronicleRecorder(scribe, []).through(state, new RecordingSink());
    colony.lose(known, 'hunger', 0, 1, sink);
    colony.lose(other, 'hunger', 0, 1, sink);
    expect(state.chronicle.log.entries.map((e) => [e.kind, e.name, e.param])).toEqual([
      ['farewell', known.name, 'hunger'],
    ]);
    expect(state.chronicle.watch.departed).toBe(2);
  });
});

describe('the feast and the heavy losses in the chronicle (M5-03b)', () => {
  const kinds = (state: SimState) =>
    state.chronicle.log.entries.map((e) => [e.kind, e.param, e.count]);

  it('gives the great feast its own line instead of the everyday one', () => {
    const { state, scribe } = chronicled();
    const story = { feast: { foodId: 3 } };
    const told = { ...state, story } as unknown as SimState;
    const { feastFoods } = CHRONICLE_BALANCE;
    const sink = new ChronicleRecorder(scribe, feastFoods).through(told, new RecordingSink());
    sink.emit({ type: 'FoodEaten', id: 3, kind: 'apple' });
    sink.emit({ type: 'FeastOver', foodId: 3, kind: 'wildApple', eaten: true, takenMg: 41.6 });
    expect(kinds(state)).toEqual([['bounty', 'wildApple', 42]]);
  });

  it('tells of a hunt and a larva only from a heavy loss', () => {
    const { state, scribe } = chronicled();
    const marks = { hunt: 3, aphids: 6 };
    const sink = new ChronicleRecorder(scribe, [], marks).through(state, new RecordingSink());
    const hunt = { type: 'HuntEnded', outcome: 'fled', prey: 'beetle' } as const;
    sink.emit({ ...hunt, lost: 2 } as never);
    sink.emit({ type: 'AphidsEaten', plant: 0, count: 5 });
    expect(kinds(state)).toEqual([]);
    sink.emit({ ...hunt, lost: 3 } as never);
    sink.emit({ type: 'AphidsEaten', plant: 0, count: 9 });
    expect(kinds(state)).toEqual([
      ['huntLoss', 'beetle', 3],
      ['aphidsEaten', null, 9],
    ]);
  });

  it('tells of the last aphids’ end on a plant the colony knows', () => {
    const { state, scribe } = chronicled();
    const aphids = { byPlant: (plant: number) => ({ known: plant === 1 }) };
    const told = { ...state, aphids } as unknown as SimState;
    const sink = new ChronicleRecorder(scribe, []).through(told, new RecordingSink());
    sink.emit({ type: 'AphidEggsLaid', plant: 0 } as never);
    expect(kinds(state)).toEqual([]);
    sink.emit({ type: 'AphidEggsLaid', plant: 1 } as never);
    expect(kinds(state).map(([kind]) => kind)).toEqual(['aphidsGone']);
  });
});

describe('the spider in the chronicle (MS-11)', () => {
  it('tells what its visit came to', () => {
    const { state, scribe } = chronicled();
    const sink = new ChronicleRecorder(scribe, []).through(state, new RecordingSink());
    const left = (caught: number, killed: boolean, driven: boolean) =>
      sink.emit({ type: 'SpiderLeft', caught, killed, driven });
    left(0, true, false);
    left(2, true, false);
    left(1, false, false);
    left(1, true, true);
    expect(state.chronicle.log.entries.map((e) => [e.kind, e.param, e.count])).toEqual([
      ['spider', 'none', 0],
      ['spider', 'caught', 2],
      ['spider', 'scared', 1],
      ['spider', 'driven', null],
    ]);
  });
});

describe('ChronicleSystem', () => {
  it('takes what holds at its first run as known, and tells a new peak later', () => {
    const { state, scribe } = chronicled();
    const system = new ChronicleSystem(scribe, CHRONICLE_BALANCE, () => 1);
    run(system, state);
    expect(state.chronicle.log.entries).toEqual([]);
    expect(state.chronicle.watch.peak).toBe(10);
    for (let i = 0; i < 40; i++) state.colony?.record.hatch(12 + i + 1);
    run(system, state);
    expect(state.chronicle.log.entries.map((e) => [e.kind, e.count])).toEqual([['peak', 40]]);
  });

  it('writes a row for every garden day that ended, the slept-through ones with no counts', () => {
    const { state, scribe } = chronicled();
    const system = new ChronicleSystem(scribe, CHRONICLE_BALANCE, () => 1);
    run(system, state);
    state.chronicle.watch.hatched = 3;
    at(state, START + 2 * DAY + 1_000);
    run(system, state);
    const rows = state.chronicle.series.rows;
    expect(rows.map((r) => [r.day, r.hatched])).toEqual([
      [20_000, 3],
      [20_001, 0],
    ]);
    expect(rows[0]?.workers).toBe(state.colony?.workers);
    expect(state.chronicle.watch.day).toBe(20_002);
    expect(state.chronicle.watch.hatched).toBe(0);
  });

  it('counts the minutes of rain by the garden clock, however long the steps', () => {
    const minutes = (stepMs: number) => {
      const { state, scribe } = chronicled();
      const state2 = { ...state, weather: { kind: 'rain' } as SimState['weather'] };
      const system = new ChronicleSystem(scribe, CHRONICLE_BALANCE, () => 1);
      for (let t = 0; t <= 3_600_000; t += stepMs) {
        at(state2, START + t);
        run(system, state2);
      }
      return state2.chronicle.watch.rainMs / 60_000;
    };
    expect(minutes(1_000)).toBe(60);
    expect(minutes(600_000)).toBe(60);
  });

  it("tells a famine's start once the colony has gone long enough without, and its end", () => {
    const { state, scribe } = chronicled();
    const system = new ChronicleSystem(scribe, CHRONICLE_BALANCE, () => 1);
    run(system, state);
    const days = state.colony?.hardship.days;
    if (!days) throw new Error('a colony expected');
    days[LACK_HUNGER] = CHRONICLE_BALANCE.famineBeginDays / 2;
    run(system, state);
    expect(state.chronicle.log.entries).toEqual([]);
    days[LACK_HUNGER] = CHRONICLE_BALANCE.famineBeginDays;
    run(system, state);
    run(system, state);
    days[LACK_HUNGER] = 0;
    run(system, state);
    expect(state.chronicle.log.entries.map((e) => [e.kind, e.param])).toEqual([
      ['famineBegan', 'hunger'],
      ['famineEnded', 'hunger'],
    ]);
  });
});

describe('the queen and the favourites in the chronicle (M2-07d)', () => {
  it('tells a favourite’s end with the days it lived, and a known ant’s plainly', () => {
    const { state, scribe } = chronicled();
    const colony = state.colony;
    const workers = colony?.population.agents.filter((ant) => ant.caste === 'worker') ?? [];
    const [starred, known] = workers;
    if (!colony || !starred || !known) throw new Error('workers expected');
    starred.star(true);
    known.meet();
    const sink = new ChronicleRecorder(scribe, []).through(state, new RecordingSink());
    const now = starred.bornAt + 40 * DAY;
    colony.lose(starred, 'age', now, 1, sink);
    colony.lose(known, 'thirst', now, 1, sink);
    expect(state.chronicle.log.entries.map((e) => [e.kind, e.name, e.param, e.count])).toEqual([
      ['favourite', starred.name, 'age', 40],
      ['farewell', known.name, 'thirst', null],
    ]);
    expect(colony.departed.byId(starred.id)?.favourite).toBe(true);
  });

  it('remembers a leader for the tasks it led, favourite or not (M10-04)', () => {
    const { state, scribe } = chronicled();
    const colony = state.colony;
    const leader = colony?.population.agents.find((ant) => ant.caste === 'worker');
    if (!colony || !leader) throw new Error('a worker expected');
    leader.star(true);
    leader.life.did('led', leader.bornAt, 4);
    const sink = new ChronicleRecorder(scribe, []).through(state, new RecordingSink());
    colony.lose(leader, 'fight', leader.bornAt + DAY, 1, sink);
    expect(state.chronicle.log.entries.map((e) => [e.kind, e.name, e.param, e.count])).toEqual([
      ['leaderLost', leader.name, 'fight', 4],
    ]);
  });

  it('meets the queen silently, then tells her ageing at each mark, and her weakening', () => {
    const { state, scribe } = chronicled();
    let share = 0.95;
    const system = new ChronicleSystem(scribe, CHRONICLE_BALANCE, () => share);
    const queen = state.colony?.queen;
    if (!queen) throw new Error('a queen expected');
    run(system, state);
    expect(state.chronicle.log.entries).toEqual([]);
    share = 0.85;
    run(system, state);
    run(system, state);
    share = 0.45;
    run(system, state);
    queen.strain(-0.3);
    run(system, state);
    queen.strain(0.25);
    run(system, state);
    queen.strain(1);
    run(system, state);
    expect(state.chronicle.log.entries.map((e) => [e.kind, e.count, e.category])).toEqual([
      ['queenAgeing', 90, 'queen'],
      ['queenAgeing', 50, 'queen'],
      ['queenWeakened', null, 'queen'],
      ['queenRecovered', null, 'queen'],
    ]);
    expect(state.chronicle.log.entries[0]?.antId).toBe(queen.id);
  });
});
