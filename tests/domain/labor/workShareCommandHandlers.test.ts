import { WorkShares } from '@domain/labor/WorkShares';
import type { Command, RejectionCode } from '@domain/sim/Command';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { outsideSplit } from '../../support/shares';
import { createState, RecordingSink, testCommandHandlers } from '../../support/testSimulation';

/** The starting colony: twelve workers. */
function setup(withColony = true) {
  const state = {
    ...createState(),
    colony: withColony ? testColony() : null,
    shares: withColony ? new WorkShares(outsideSplit(50, 50, 0)) : null,
  };
  const sink = new RecordingSink();
  const processor = new CommandProcessor(testCommandHandlers());
  const run = (kind: unknown, count: unknown): RejectionCode | null => {
    const before = sink.events.length;
    processor.enqueue({ type: 'AssignWorkers', kind, count } as Command);
    processor.applyQueued(state, sink);
    const event = sink.events[before];
    return event?.type === 'CommandRejected' ? event.reason : null;
  };
  return { state, run };
}

describe('AssignWorkers', () => {
  it('assigns from the free workers, and no more than there are', () => {
    const { state, run } = setup();
    const before = state.shares?.crewOf(12);
    if (!before) throw new Error('a split expected');
    const free = before.reserve;
    expect(free).toBeGreaterThan(1);
    expect(run('forage', before.forage + 1)).toBeNull();
    expect(state.shares?.crew()).toEqual({
      ...before,
      forage: before.forage + 1,
      reserve: free - 1,
    });
    expect(run('forage', before.forage + 1)).toBe('no-change');
    expect(run('clean', 500)).toBeNull();
    expect(state.shares?.crew()).toMatchObject({ clean: free - 1, reserve: 0 });
    expect(run('tend', 12)).toBe('no-change');
  });

  it('turns down what is no work or no whole number', () => {
    const { state, run } = setup();
    expect(run('reserve', 1)).toBe('invalid-value');
    expect(run('sleep', 1)).toBe('invalid-value');
    expect(run('forage', -1)).toBe('invalid-value');
    expect(run('forage', 1.5)).toBe('invalid-value');
    expect(run('forage', '3')).toBe('invalid-value');
    expect(state.shares?.crew()).toBeNull();
  });

  it('has nothing to split without a colony', () => {
    expect(setup(false).run('forage', 2)).toBe('no-change');
  });
});

describe('SetAphidEating', () => {
  const APHIDS = { byPlant: (plant: number) => (plant < 2 ? {} : null) } as never;
  const choose = (state: ReturnType<typeof setup>['state'], on: unknown, plant = 0) => {
    const sink = new RecordingSink();
    const processor = new CommandProcessor(testCommandHandlers());
    processor.enqueue({ type: 'SetAphidEating', plant, on } as Command);
    processor.applyQueued({ ...state, aphids: APHIDS }, sink);
    const event = sink.events[0];
    return event?.type === 'CommandRejected' ? event.reason : null;
  };

  it('starts off, and is switched on and off plant by plant', () => {
    const { state } = setup();
    expect(state.shares?.eating).toEqual([]);
    expect(choose(state, false)).toBe('no-change');
    expect(choose(state, true, 1)).toBeNull();
    expect(choose(state, true)).toBeNull();
    expect(state.shares?.eating).toEqual([0, 1]);
    expect(choose(state, false)).toBeNull();
    expect(state.shares?.eating).toEqual([1]);
  });

  it('refuses odd values, a plant without aphids and a game without a colony', () => {
    expect(choose(setup().state, 'yes')).toBe('invalid-value');
    expect(choose(setup().state, true, 7)).toBe('not-found');
    expect(choose(setup(false).state, true)).toBe('no-change');
  });
});
