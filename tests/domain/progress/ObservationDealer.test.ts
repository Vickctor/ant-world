import { OBSERVATION_BOOK } from '@content/observations/observationBook';
import type { AntActivity } from '@domain/agents/AntActivity';
import { BROOD_STAGES } from '@domain/colony/Brood';
import { SeededRng } from '@domain/core/SeededRng';
import { MS_PER_DAY, MS_PER_HOUR } from '@domain/core/units';
import {
  OBSERVATION_IDS,
  type ObservationDefinition,
  observationMatches,
} from '@domain/progress/Observation';
import { ObservationDealer } from '@domain/progress/ObservationDealer';
import { ObservationLog } from '@domain/progress/ObservationLog';
import type { SimState } from '@domain/sim/SimState';
import { FixedOffsetCalendar } from '@domain/time/Calendar';
import { REGION_NEST, REGION_SURFACE } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { at, noteState } from '../../support/noteFixtures';
import { RecordingSink } from '../../support/testSimulation';

const BOOK = OBSERVATION_BOOK as readonly ObservationDefinition[];
const DAY_100 = 100 * MS_PER_DAY;

function setup() {
  const state: SimState = { ...noteState(), observations: new ObservationLog(null, 3) };
  at(state, DAY_100 + 9 * MS_PER_HOUR);
  const dealer = new ObservationDealer(BOOK, new FixedOffsetCalendar(60));
  const log = state.observations;
  if (!log) throw new Error('a log');
  return { state, dealer, log, rng: new SeededRng(5) };
}

const activity = (over: Partial<AntActivity>): AntActivity => ({
  kind: 'resting',
  region: 0,
  chamber: null,
  food: null,
  young: null,
  work: null,
  ...over,
});

describe('ObservationDealer', () => {
  it('has an observation for every id, in the journal’s order', () => {
    expect(BOOK.map((entry) => entry.id)).toEqual([...OBSERVATION_IDS]);
  });

  it('works the garden day out from the local clock', () => {
    const { dealer } = setup();
    // One hour ahead of UTC: 23:30 UTC is already the next local day.
    expect(dealer.dayOf(DAY_100 + 22 * MS_PER_HOUR)).toBe(100);
    expect(dealer.dayOf(DAY_100 + 23.5 * MS_PER_HOUR)).toBe(101);
  });

  it('deals three different observations, only ones whose needs hold', () => {
    const { state, dealer, log, rng } = setup();
    dealer.deal(state, log, rng);
    const open = log.slots.map((slot) => slot.id);
    expect(open.every((id) => id !== null)).toBe(true);
    expect(new Set(open).size).toBe(3);
    // The test colony has no young, no corpses, no waste, no known aphids, no food lying.
    for (const id of open) {
      expect(BOOK.find((entry) => entry.id === id)?.needs).toEqual([]);
    }
  });

  it('deals a made place anew only on the next garden day', () => {
    const { state, dealer, log, rng } = setup();
    dealer.deal(state, log, rng);
    log.make(0, state.clock.worldMs, dealer.dayOf(state.clock.worldMs), new RecordingSink(), 1);
    dealer.deal(state, log, rng);
    expect(log.slots[0]?.id).toBeNull();
    at(state, DAY_100 + 23.5 * MS_PER_HOUR);
    dealer.deal(state, log, rng);
    expect(log.slots[0]?.id).not.toBeNull();
    expect(log.slots[0]?.id).not.toBe(log.made[0]?.id);
  });

  it('deals the young’s observations while there are young of that stage', () => {
    const { state, dealer, log } = setup();
    state.colony?.brood.add(BROOD_STAGES.indexOf('pupa'), 3, 0, 0);
    const dealt = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      const fresh = new ObservationLog(null, 3);
      dealer.deal(state, fresh, new SeededRng(seed));
      for (const slot of fresh.slots) if (slot.id) dealt.add(slot.id);
    }
    expect(dealt.has('carryPupa')).toBe(true);
    expect(dealt.has('carryEgg')).toBe(false);
    expect(log.slots.every((slot) => slot.id === null)).toBe(true);
  });

  it('deals alike from the same seed: the same state, the same tasks', () => {
    const a = setup();
    const b = setup();
    a.dealer.deal(a.state, a.log, a.rng);
    b.dealer.deal(b.state, b.log, b.rng);
    expect(a.log.data()).toEqual(b.log.data());
  });
});

describe('observationMatches', () => {
  const entry = (id: string) => BOOK.find((one) => one.id === id) as ObservationDefinition;

  it('matches the activity, and the food or the young one where the task names it', () => {
    expect(observationMatches(entry('feedLarva'), activity({ kind: 'feeding' }))).toBe(true);
    expect(observationMatches(entry('feedLarva'), activity({ kind: 'resting' }))).toBe(false);
    const carrying = activity({ kind: 'carrying', food: 'seeds' });
    expect(observationMatches(entry('carrySeed'), carrying)).toBe(true);
    expect(observationMatches(entry('carryInsect'), carrying)).toBe(false);
    const scouting = activity({ kind: 'scouting', region: REGION_NEST });
    expect(observationMatches(entry('scout'), scouting)).toBe(false);
    expect(observationMatches(entry('scout'), { ...scouting, region: REGION_SURFACE })).toBe(true);
    const pupa = activity({ kind: 'carryingBrood', young: 'pupa' });
    expect(observationMatches(entry('carryPupa'), pupa)).toBe(true);
    expect(observationMatches(entry('carryEgg'), pupa)).toBe(false);
  });
});
