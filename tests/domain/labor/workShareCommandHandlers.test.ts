import { WorkShares } from '@domain/labor/WorkShares';
import type { Command, RejectionCode } from '@domain/sim/Command';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
import { describe, expect, it } from 'vitest';
import { outsideSplit } from '../../support/shares';
import { createState, RecordingSink, testCommandHandlers } from '../../support/testSimulation';

function setup(withColony = true) {
  const state = {
    ...createState(),
    shares: withColony ? new WorkShares(outsideSplit(50, 50, 0)) : null,
  };
  const sink = new RecordingSink();
  const processor = new CommandProcessor(testCommandHandlers());
  const run = (shares: unknown): RejectionCode | null => {
    const before = sink.events.length;
    processor.enqueue({ type: 'SetWorkShares', shares } as Command);
    processor.applyQueued(state, sink);
    const event = sink.events[before];
    return event?.type === 'CommandRejected' ? event.reason : null;
  };
  return { state, run };
}

describe('SetWorkShares', () => {
  it('sets the split of the outside work', () => {
    const { state, run } = setup();
    expect(run(outsideSplit(80, 20, 0))).toBeNull();
    expect(state.shares?.data()).toEqual(outsideSplit(80, 20, 0));
    expect(run(outsideSplit(80, 20, 0))).toBe('no-change');
  });

  it('turns down a split that is not whole percent together 100', () => {
    const { state, run } = setup();
    expect(run({ ...outsideSplit(80, 20, 0), forage: 80 })).toBe('invalid-value');
    expect(run({ forage: 80 })).toBe('invalid-value');
    expect(run({ forage: 79.5, tend: 20.5 })).toBe('invalid-value');
    expect(run('half')).toBe('invalid-value');
    expect(state.shares?.data()).toEqual(outsideSplit(50, 50, 0));
  });

  it('has nothing to split without a colony', () => {
    expect(setup(false).run(outsideSplit(80, 20, 0))).toBe('no-change');
  });
});
