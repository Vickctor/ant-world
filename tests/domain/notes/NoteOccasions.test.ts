import { NOTES_BALANCE } from '@content/balance/notes';
import { bioMs, epochMs, simMs } from '@domain/core/units';
import { WorkShares } from '@domain/labor/WorkShares';
import { noteCommandHandlers } from '@domain/notes/noteCommandHandlers';
import { ShiftSystem } from '@domain/notes/ShiftSystem';
import type { Command, RejectionCode } from '@domain/sim/Command';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
import type { SimState } from '@domain/sim/SimState';
import { describe, expect, it } from 'vitest';
import {
  at,
  cleanlinessTo,
  HOUR,
  noteOccasions,
  noteState,
  proteinTo,
  SLOT,
} from '../../support/noteFixtures';
import { outsideSplit } from '../../support/shares';
import { RecordingSink, testCommandHandlers } from '../../support/testSimulation';

const occasions = noteOccasions();
const MAX_MS = NOTES_BALANCE.shift.maxMs;

function runShift(state: SimState): void {
  new ShiftSystem(occasions).update({
    state,
    events: new RecordingSink(),
    tick: 0,
    simMs: simMs(0),
    bioMs: bioMs(0),
    wallMs: epochMs(0),
    dtSim: simMs(0),
    dtBio: bioMs(0),
  });
}

function chooser(state: SimState) {
  const processor = new CommandProcessor({
    ...testCommandHandlers(),
    ...noteCommandHandlers(occasions, MAX_MS),
  });
  const sink = new RecordingSink();
  return (command: Command): RejectionCode | null => {
    const before = sink.events.length;
    processor.enqueue(command);
    processor.applyQueued(state, sink);
    const event = sink.events[before];
    return event?.type === 'CommandRejected' ? event.reason : null;
  };
}

describe('NoteOccasions', () => {
  it('sees the rain coming in the next hours, and when it begins', () => {
    const coming = noteState({ coming: 'rain' });
    expect(occasions.holds(coming, 'rain')).toBe(true);
    expect(occasions.rainStart(coming)).toBe((SLOT + 1) * HOUR);
    expect(occasions.holds(noteState({ coming: 'clear' }), 'rain')).toBe(false);
    // While it rains, it is not coming any more.
    const raining = noteState({ kind: 'rain', coming: 'rain' });
    expect(occasions.raining(raining)).toBe(true);
    expect(occasions.rainStart(raining)).toBeNull();
  });

  it('holds protein and waste until their meters are back', () => {
    const state = noteState();
    proteinTo(state, 20);
    expect(occasions.holds(state, 'protein')).toBe(true);
    proteinTo(state, NOTES_BALANCE.protein.recoverAt + 1);
    expect(occasions.holds(state, 'protein')).toBe(false);
    cleanlinessTo(state, 20);
    expect(occasions.holds(state, 'waste')).toBe(true);
    cleanlinessTo(state, NOTES_BALANCE.waste.recoverAt + 1);
    expect(occasions.holds(state, 'waste')).toBe(false);
  });

  it('holds nothing without workers', () => {
    const state = noteState({ coming: 'rain', workers: 0 });
    proteinTo(state, 0);
    expect(occasions.holds(state, 'rain')).toBe(false);
    expect(occasions.holds(state, 'protein')).toBe(false);
  });
});

describe('ChooseNote', () => {
  it('sets an answer’s shift going, until the rain begins', () => {
    const state = noteState({ coming: 'rain' });
    const now = state.clock.worldMs;
    expect(chooser(state)({ type: 'ChooseNote', option: 'gatherBeforeRain' })).toBeNull();
    expect(state.temporary?.shift).toEqual({
      option: 'gatherBeforeRain',
      sinceMs: now,
      untilMs: (SLOT + 1) * HOUR,
    });
  });

  it('lasts three hours at most', () => {
    const state = noteState();
    proteinTo(state, 10);
    const now = state.clock.worldMs;
    expect(chooser(state)({ type: 'ChooseNote', option: 'seekProtein' })).toBeNull();
    expect(state.temporary?.shift?.untilMs).toBe(now + MAX_MS);
  });

  it('turns down a late answer, the same answer twice, an unknown one', () => {
    const state = noteState({ coming: 'clear' });
    const choose = chooser(state);
    expect(choose({ type: 'ChooseNote', option: 'homeBeforeRain' })).toBe('no-occasion');
    expect(choose({ type: 'ChooseNote', option: 'cleanMore' })).toBe('no-occasion');
    expect(choose({ type: 'ChooseNote', option: 'bribe' } as unknown as Command)).toBe(
      'invalid-value',
    );
    proteinTo(state, 10);
    expect(choose({ type: 'ChooseNote', option: 'aphidsWait' })).toBeNull();
    expect(choose({ type: 'ChooseNote', option: 'aphidsWait' })).toBe('no-change');
    expect(state.temporary?.shift?.option).toBe('aphidsWait');
  });

  it('ends when the player moves the sliders', () => {
    const state = noteState();
    proteinTo(state, 10);
    const choose = chooser(state);
    expect(choose({ type: 'ChooseNote', option: 'seekProtein' })).toBeNull();
    const shares = outsideSplit(50, 50, 0);
    expect(choose({ type: 'SetWorkShares', shares })).toBeNull();
    expect(state.temporary?.shift).toBeNull();
    expect(state.shares).toEqual(new WorkShares(shares));
  });
});

describe('ShiftSystem', () => {
  it('ends a shift about rain once it rains, or at its end', () => {
    const state = noteState({ coming: 'rain' });
    state.temporary?.start('homeBeforeRain', state.clock.worldMs, (SLOT + 1) * HOUR);
    runShift(state);
    expect(state.temporary?.shift).not.toBeNull();
    at(state, (SLOT + 1) * HOUR);
    runShift(state);
    expect(state.temporary?.shift).toBeNull();
  });

  it('ends a shift about protein or waste once the meter is back', () => {
    const state = noteState();
    proteinTo(state, 10);
    state.temporary?.start('seekProtein', state.clock.worldMs, state.clock.worldMs + MAX_MS);
    runShift(state);
    expect(state.temporary?.shift).not.toBeNull();
    proteinTo(state, NOTES_BALANCE.protein.recoverAt);
    runShift(state);
    expect(state.temporary?.shift).toBeNull();
    cleanlinessTo(state, 10);
    state.temporary?.start('cleanMore', state.clock.worldMs, state.clock.worldMs + MAX_MS);
    runShift(state);
    expect(state.temporary?.shift).not.toBeNull();
    cleanlinessTo(state, NOTES_BALANCE.waste.recoverAt);
    runShift(state);
    expect(state.temporary?.shift).toBeNull();
  });

  it('ends any shift when the last worker is gone', () => {
    const state = noteState({ workers: 0 });
    state.temporary?.start('gatherBeforeRain', state.clock.worldMs, state.clock.worldMs + HOUR);
    runShift(state);
    expect(state.temporary?.shift).toBeNull();
  });
});
