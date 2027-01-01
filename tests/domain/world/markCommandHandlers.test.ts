import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import type { Command, RejectionCode } from '@domain/sim/Command';
import type { CommandHandlers } from '@domain/sim/CommandHandler';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
import { MarkRegistry } from '@domain/world/MarkRegistry';
import { markCommandHandlers, NO_GARDEN_MARK_HANDLERS } from '@domain/world/markCommandHandlers';
import { describe, expect, it } from 'vitest';
import { createState, RecordingSink, testCommandHandlers } from '../../support/testSimulation';

const GARDEN = { halfMm: 250, entrance: { x: 30, z: 35 } };

function setup(handlers: Pick<CommandHandlers, 'MarkSurface' | 'ClearMark'>) {
  const state = { ...createState(), marks: new MarkRegistry(null) };
  const sink = new RecordingSink();
  const processor = new CommandProcessor({ ...testCommandHandlers(), ...handlers });
  const run = (command: Command): RejectionCode | null => {
    const before = sink.events.length;
    processor.enqueue(command);
    processor.applyQueued(state, sink);
    const event = sink.events[before];
    return event?.type === 'CommandRejected' ? event.reason : null;
  };
  return { state, run };
}

const mark = (kind: 'gather' | 'avoid', x: number, z: number, radiusMm = 30): Command => ({
  type: 'MarkSurface',
  kind,
  x,
  z,
  radiusMm,
});

describe('mark commands', () => {
  const handlers = markCommandHandlers(DIRECTIVES_BALANCE.marks, GARDEN);

  it('marks the garden and clears a mark', () => {
    const { state, run } = setup(handlers);
    expect(run(mark('gather', -100, 50))).toBeNull();
    expect(run(mark('avoid', 150, -100, 15))).toBeNull();
    expect(state.marks.marks.map((m) => [m.id, m.kind])).toEqual([
      [1, 'gather'],
      [2, 'avoid'],
    ]);
    expect(run({ type: 'ClearMark', markId: 1 })).toBeNull();
    expect(run({ type: 'ClearMark', markId: 1 })).toBe('not-found');
    expect(state.marks.marks.map((m) => m.id)).toEqual([2]);
  });

  it('lets a gather mark lie out in the 20 m forest, an avoid mark not (M8-28)', () => {
    const { run } = setup(
      markCommandHandlers(DIRECTIVES_BALANCE.marks, { ...GARDEN, gatherHalfMm: 10_000 }),
    );
    expect(run(mark('gather', 6_000, -4_000))).toBeNull();
    expect(run(mark('gather', 10_500, 0))).toBe('outside-garden');
    expect(run(mark('avoid', 6_000, -4_000))).toBe('outside-garden');
  });

  it('keeps an avoid mark clear of the entrance, but not a gather mark', () => {
    const { run } = setup(handlers);
    // Its edge 25 mm from the entrance: too near.
    expect(run(mark('avoid', 30 + 55, 35, 30))).toBe('near-entrance');
    expect(run(mark('avoid', 30 + 71, 35, 30))).toBeNull();
    expect(run(mark('gather', 30, 35, 30))).toBeNull();
  });

  it('turns down marks outside the garden, of the wrong size, or too many', () => {
    const { run } = setup(handlers);
    expect(run(mark('gather', 260, 0))).toBe('outside-garden');
    expect(run(mark('gather', 0, -300))).toBe('outside-garden');
    expect(run(mark('gather', 0, 0, 5))).toBe('invalid-value');
    expect(run(mark('gather', 0, 0, 500))).toBe('invalid-value');
    expect(run(mark('gather', Number.NaN, 0))).toBe('invalid-value');
    expect(run({ ...mark('gather', 0, 0), kind: 'dig' } as unknown as Command)).toBe(
      'invalid-value',
    );
    expect(run({ type: 'ClearMark', markId: 1.5 })).toBe('invalid-value');
    for (let k = 0; k < DIRECTIVES_BALANCE.marks.maxMarks; k++) {
      expect(run(mark('gather', -200 + k * 50, -150))).toBeNull();
    }
    expect(run(mark('gather', 0, 150))).toBe('too-many');
  });

  it('has nothing to mark without a garden', () => {
    const { state, run } = setup(NO_GARDEN_MARK_HANDLERS);
    expect(run(mark('gather', 0, 0))).toBe('no-change');
    expect(run({ type: 'ClearMark', markId: 1 })).toBe('not-found');
    expect(state.marks.marks).toHaveLength(0);
  });
});
