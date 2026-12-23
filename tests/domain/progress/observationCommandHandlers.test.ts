import { OBSERVATION_BOOK } from '@content/observations/observationBook';
import type { AntActivity } from '@domain/agents/AntActivity';
import { MS_PER_DAY, MS_PER_HOUR } from '@domain/core/units';
import type { ObservationDefinition } from '@domain/progress/Observation';
import { ObservationDealer } from '@domain/progress/ObservationDealer';
import { ObservationLog } from '@domain/progress/ObservationLog';
import { observationCommandHandlers } from '@domain/progress/observationCommandHandlers';
import type { SimState } from '@domain/sim/SimState';
import { FixedOffsetCalendar } from '@domain/time/Calendar';
import { describe, expect, it } from 'vitest';
import { at, noteState } from '../../support/noteFixtures';
import { RecordingSink } from '../../support/testSimulation';

const BOOK = OBSERVATION_BOOK as readonly ObservationDefinition[];

/** A colony with `rest`, `doze` and `scout` open, and ants doing what `doing` says. */
function setup() {
  const state: SimState = { ...noteState(), observations: new ObservationLog(null, 3) };
  at(state, 50 * MS_PER_DAY + 10 * MS_PER_HOUR);
  const log = state.observations as ObservationLog;
  log.open(0, 'rest');
  log.open(1, 'doze');
  log.open(2, 'scout');
  const doing = new Map<number, AntActivity>();
  const activities = { activityOf: (id: number) => doing.get(id) ?? null };
  const dealer = new ObservationDealer(BOOK, new FixedOffsetCalendar());
  const handlers = observationCommandHandlers(dealer, activities);
  const does = (id: number, kind: AntActivity['kind']) =>
    doing.set(id, { kind, region: 0, chamber: null, food: null, young: null, work: null });
  return { state, log, handlers, does, sink: new RecordingSink() };
}

describe('observationCommandHandlers', () => {
  it('makes an observation only on an ant doing it now', () => {
    const { state, log, handlers, does, sink } = setup();
    const record = handlers.RecordObservation;
    does(4, 'carrying');
    expect(record.validate(state, { type: 'RecordObservation', antId: 4 })).toBe('no-change');
    expect(record.validate(state, { type: 'RecordObservation', antId: 99 })).toBe('no-change');
    does(5, 'dozing');
    expect(record.validate(state, { type: 'RecordObservation', antId: 5 })).toBeNull();
    record.apply(state, { type: 'RecordObservation', antId: 5 }, sink);
    expect(log.made.map((made) => made.id)).toEqual(['doze']);
    expect(log.slots[1]).toEqual({ id: null, fromDay: 51 });
    expect(sink.events).toEqual([{ type: 'ObservationMade', id: 'doze', antId: 5 }]);
    // The same ant again: nothing open fits any more.
    expect(record.validate(state, { type: 'RecordObservation', antId: 5 })).toBe('no-change');
  });

  it('swaps one open observation a garden day, for one not open', () => {
    const { state, log, handlers, sink } = setup();
    const swap = handlers.SwapObservation;
    expect(swap.validate(state, { type: 'SwapObservation', slot: 3 })).toBe('invalid-value');
    expect(swap.validate(state, { type: 'SwapObservation', slot: 0 })).toBeNull();
    swap.apply(state, { type: 'SwapObservation', slot: 0 }, sink);
    const id = log.slots[0]?.id;
    expect(id).not.toBeNull();
    expect(['rest', 'doze', 'scout']).not.toContain(id);
    expect(swap.validate(state, { type: 'SwapObservation', slot: 1 })).toBe('too-many');
    at(state, 51 * MS_PER_DAY + MS_PER_HOUR);
    expect(swap.validate(state, { type: 'SwapObservation', slot: 1 })).toBeNull();
  });

  it('reads the made observations once', () => {
    const { state, handlers, does, sink } = setup();
    const see = handlers.SeeObservations;
    expect(see.validate(state, { type: 'SeeObservations' })).toBe('no-change');
    does(1, 'resting');
    handlers.RecordObservation.apply(state, { type: 'RecordObservation', antId: 1 }, sink);
    expect(see.validate(state, { type: 'SeeObservations' })).toBeNull();
    see.apply(state, { type: 'SeeObservations' }, sink);
    expect(state.observations?.unseen).toBe(0);
  });
});
