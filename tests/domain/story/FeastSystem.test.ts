import { STORY_BALANCE } from '@content/balance/story';
import { bioMs, epochMs, MS_PER_DAY, MS_PER_MINUTE, simMs } from '@domain/core/units';
import type { PreyKind } from '@domain/prey/PreyBalance';
import type { SimState } from '@domain/sim/SimState';
import { FeastSystem } from '@domain/story/FeastSystem';
import { Story } from '@domain/story/Story';
import type { Season } from '@domain/time/Season';
import type { FoodItem, FoodKind } from '@domain/world/FoodItem';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { createState, RecordingSink } from '../../support/testSimulation';

const DAY0 = 20_000;
const START = DAY0 * MS_PER_DAY + 10 * 60 * MS_PER_MINUTE;
const GOOD_MS = 24 * 60 * MS_PER_MINUTE;
const DAYS = {
  dayOf: (ms: number) => Math.floor(ms / MS_PER_DAY),
  minuteOfDay: (ms: number) => (ms % MS_PER_DAY) / MS_PER_MINUTE,
};

interface Visit {
  readonly id: number;
  readonly kind: PreyKind;
}

function setup({ season = 'summer' as Season, workers = 60, seed = 5 } = {}) {
  const items: (Pick<FoodItem, 'id'> & { spoiled: boolean; takenMg: number })[] = [];
  const visits: Visit[] = [];
  const herd = {
    ...{ lure: null, spiderDay: null as number | null, full: false, items: visits },
    byId: (id: number) => visits.find((v) => v.id === id) ?? null,
    add: (visit: Visit) => visits.push(visit),
  };
  const spawner = {
    drop: (kind: FoodKind, id: number, now: number) => ({
      ...{ id, kind, x: 150, z: 0, spoiled: false, takenMg: 0, leftMg: 60 },
      freshUntil: now + GOOD_MS,
    }),
  };
  const system = new FeastSystem({
    ...{ seed, days: DAYS, seasons: { seasonAt: () => season } },
    spawner: spawner as never,
    visits: {
      slotOf: (ms: number) => Math.floor(ms / 1_800_000),
      callNear: (id: number, kind: PreyKind) => ({ id, kind }),
    } as never,
    ...{ balance: STORY_BALANCE.feast, foodSlotMs: 3_600_000, weakWorkers: 40 },
    awayStepMs: 5_000,
  });
  const food = {
    byId: (id: number) => items.find((f) => f.id === id) ?? null,
    add: (item: never) => items.push(item),
    items,
  };
  const story = new Story();
  const state = {
    ...{ ...createState(seed), story, colony: testColony(1, 1, workers) },
    ...{ food, prey: herd, sight: null },
  } as unknown as SimState;
  const sink = new RecordingSink();
  const setTime = (worldMs: number) =>
    state.clock.restore({ tick: 1, simMs: 0, bioMs: 0, wallMs: 0, worldMs });
  setTime(START);
  const at = (minutes: number, dt = 1_000) => {
    setTime(START + minutes * MS_PER_MINUTE);
    system.update({
      ...{ state, events: sink, tick: 1, simMs: simMs(0), bioMs: bioMs(0) },
      ...{ wallMs: epochMs(0), dtSim: simMs(dt), dtBio: bioMs(0) },
    });
  };
  const fall = () => system.fall(state, DAY0, sink);
  const told = (type: string) => sink.events.filter((event) => event.type === type);
  return { story, items, visits, herd, at, fall, told };
}

describe('FeastSystem', () => {
  it('drops what the season gives, and nothing in winter', () => {
    const kinds = (season: Season) =>
      new Set(
        Array.from({ length: 12 }, (_, seed) => {
          const { fall, story } = setup({ season, seed });
          return fall() ? story.feast?.kind : null;
        }),
      );
    expect(kinds('spring')).toEqual(new Set(['bigCaterpillar']));
    expect(kinds('summer')).toEqual(new Set(['raspberry', 'blackberry']));
    expect(kinds('autumn')).toEqual(new Set(['wildApple', 'wildPear']));
    expect(kinds('winter')).toEqual(new Set([null]));
  });

  it('calls the spider once, within the hour and a half', () => {
    const { fall, at, visits, herd, told } = setup();
    fall();
    at(39);
    expect(visits).toHaveLength(0);
    expect(herd.lure).not.toBeNull();
    at(81);
    at(82);
    expect(visits.map(({ kind }) => kind)).toEqual(['spider']);
    expect(herd.spiderDay).toBe(DAY0);
    expect(told('SpiderCame')).toHaveLength(1);
  });

  it('brings no spider while away, to a weak colony, or soon after one was driven off', () => {
    const away = setup();
    away.fall();
    away.at(90, 60_000);
    away.at(91);
    const weak = setup({ workers: 20 });
    weak.fall();
    weak.at(90);
    const peace = setup();
    peace.herd.spiderDay = DAY0 + 2;
    peace.fall();
    peace.at(90);
    for (const { visits } of [away, weak, peace]) expect(visits).toHaveLength(0);
  });

  it('ends when it is eaten up, with all of it told', () => {
    const { fall, at, items, story, told, herd } = setup();
    fall();
    const item = items[0];
    if (item) item.takenMg = 20;
    at(20);
    expect(story.feast?.takenMg).toBe(20);
    items.length = 0;
    at(21);
    expect(story.feast).toBeNull();
    expect(herd.lure).toBeNull();
    expect(told('FeastOver')).toMatchObject([{ eaten: true, takenMg: 60 }]);
  });

  it('ends when it spoils, with what was carried home', () => {
    const { fall, at, items, told } = setup();
    fall();
    const item = items[0];
    if (item) item.takenMg = 20;
    at(20);
    if (item) item.spoiled = true;
    at(24 * 60 + 1);
    expect(told('FeastOver')).toMatchObject([{ eaten: false, takenMg: 20 }]);
  });
});
