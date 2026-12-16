import { RallyCall } from '@domain/rally/RallyCall';
import type { RallyCrew } from '@domain/rally/RallyCrew';
import { NO_RALLY_HANDLERS, rallyCommandHandlers } from '@domain/rally/rallyCommandHandlers';
import type { Command, RejectionCode } from '@domain/sim/Command';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
import { MarkRegistry } from '@domain/world/MarkRegistry';
import { describe, expect, it } from 'vitest';
import { createState, RecordingSink, testCommandHandlers } from '../../support/testSimulation';

const RULES = { radiusMm: 25, lastsMs: 3_600_000 };

function setup(free = 5) {
  const crew = {
    free: () => free,
    pick: (_: unknown, count: number) => [11, 12, 13, 14, 15].slice(0, Math.min(count, free)),
  } as unknown as RallyCrew;
  const food = { byId: (id: number) => (id === 7 ? { id, x: 30, z: 40 } : null) };
  const state = {
    ...createState(),
    rally: new RallyCall(null),
    marks: new MarkRegistry(null),
    food: food as never,
  };
  const sink = new RecordingSink();
  const processor = new CommandProcessor({
    ...testCommandHandlers(),
    ...rallyCommandHandlers(RULES, { halfMm: 250 }, crew),
  });
  const run = (command: Command): RejectionCode | null => {
    const before = sink.events.length;
    processor.enqueue(command);
    processor.applyQueued(state, sink);
    const event = sink.events.slice(before).find(({ type }) => type === 'CommandRejected');
    return event?.type === 'CommandRejected' ? event.reason : null;
  };
  return { state, sink, run };
}

const call = (over: Partial<Extract<Command, { type: 'CallRally' }>> = {}): Command => ({
  type: 'CallRally',
  x: 100,
  z: 50,
  foodId: null,
  count: 3,
  ...over,
});

describe('rally commands', () => {
  it('calls ants to a place for an hour of the garden', () => {
    const { state, run } = setup();
    expect(run(call())).toBeNull();
    expect(state.rally.data()).toEqual({
      x: 100,
      z: 50,
      radiusMm: 25,
      item: null,
      untilMs: state.clock.worldMs + 3_600_000,
      ants: [11, 12, 13],
      loads: 0,
    });
  });

  it('goes where the food lies, and a new call takes the old one’s place', () => {
    const { state, run } = setup();
    run(call());
    expect(run(call({ foodId: 7, count: 99 }))).toBeNull();
    expect(state.rally.data()).toMatchObject({ x: 30, z: 40, item: 7, ants: [11, 12, 13, 14, 15] });
  });

  it('turns down what cannot be', () => {
    const { state, run } = setup();
    for (const bad of [{ count: 0 }, { count: 1.5 }, { x: Number.NaN }, { foodId: 0.5 }]) {
      expect(run(call(bad))).toBe('invalid-value');
    }
    expect(run(call({ x: 251 }))).toBe('outside-garden');
    expect(run(call({ foodId: 8 }))).toBe('not-found');
    state.marks.add('avoid', 100, 50, 20);
    expect(run(call())).toBe('avoided');
    state.rally.sheltering = true;
    expect(run(call({ x: 0, z: 0 }))).toBe('sheltering');
    expect(state.rally.active).toBe(false);
    expect(setup(0).run(call())).toBe('no-free-ants');
  });

  it('calls them back', () => {
    const { state, sink, run } = setup();
    expect(run({ type: 'EndRally' })).toBe('no-change');
    run(call());
    state.rally.took();
    expect(run({ type: 'EndRally' })).toBeNull();
    expect(state.rally.active).toBe(false);
    expect(sink.events).toContainEqual({ type: 'RallyEnded', reason: 'recalled', loads: 1 });
  });

  it('has nobody to call without a colony', () => {
    const state = createState();
    expect(NO_RALLY_HANDLERS.CallRally.validate(state, call() as never)).toBe('no-change');
    expect(NO_RALLY_HANDLERS.EndRally.validate(state, { type: 'EndRally' })).toBe('no-change');
  });
});
