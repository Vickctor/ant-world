import { WorkShares } from '@domain/labor/WorkShares';
import type { Command, RejectionCode } from '@domain/sim/Command';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
import { describe, expect, it } from 'vitest';
import { createState, RecordingSink, testCommandHandlers } from '../../support/testSimulation';

function setup(withColony = true) {
  const state = {
    ...createState(),
    shares: withColony ? new WorkShares({ forage: 50, tend: 50, clean: 0 }) : null,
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
    expect(run({ forage: 80, tend: 20, clean: 0 })).toBeNull();
    expect(state.shares?.data()).toEqual({ forage: 80, tend: 20, clean: 0 });
    expect(run({ forage: 80, tend: 20, clean: 0 })).toBe('no-change');
  });

  it('turns down a split that is not whole percent together 100', () => {
    const { state, run } = setup();
    expect(run({ forage: 80, tend: 30, clean: 0 })).toBe('invalid-value');
    expect(run({ forage: 80 })).toBe('invalid-value');
    expect(run({ forage: 79.5, tend: 20.5 })).toBe('invalid-value');
    expect(run('half')).toBe('invalid-value');
    expect(state.shares?.data()).toEqual({ forage: 50, tend: 50, clean: 0 });
  });

  it('has nothing to split without a colony', () => {
    expect(setup(false).run({ forage: 80, tend: 20, clean: 0 })).toBe('no-change');
  });
});
