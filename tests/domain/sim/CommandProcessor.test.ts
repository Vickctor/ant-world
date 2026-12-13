import type { Command } from '@domain/sim/Command';
import type { CommandHandlers } from '@domain/sim/CommandHandler';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
import { TIME_COMMAND_HANDLERS } from '@domain/time/timeCommandHandlers';
import { describe, expect, it } from 'vitest';
import { createState, RecordingSink, testCommandHandlers } from '../../support/testSimulation';

function setup(phase: 'founding' | 'established' = 'established') {
  const state = createState(1, phase);
  const sink = new RecordingSink();
  const processor = new CommandProcessor(testCommandHandlers());
  return { state, sink, processor };
}

describe('CommandProcessor', () => {
  it('applies nothing until the tick boundary', () => {
    const { state, sink, processor } = setup();
    processor.enqueue({ type: 'DebugSetBioScale', scale: 500 });
    expect(processor.pending).toBe(1);
    expect(state.time.bioScale).toBe(20);

    processor.applyQueued(state, sink);
    expect(state.time.bioScale).toBe(500);
    expect(processor.pending).toBe(0);
    expect(sink.events).toEqual([]);
  });

  it('applies queued commands in arrival order', () => {
    const { state, sink, processor } = setup('founding');
    processor.enqueue({ type: 'DebugSetPhase', phase: 'landing' });
    processor.enqueue({ type: 'DebugSetPhase', phase: 'established' });
    processor.applyQueued(state, sink);
    expect(state.time.phase).toBe('established');
    expect(sink.events).toEqual([
      { type: 'PhaseChanged', from: 'founding', to: 'landing' },
      { type: 'PhaseChanged', from: 'landing', to: 'established' },
    ]);
  });

  it.each<[Command, string]>([
    [{ type: 'DebugSetBioScale', scale: 0 }, 'invalid-value'],
    [{ type: 'DebugSetBioScale', scale: Number.NaN }, 'invalid-value'],
    [{ type: 'DebugSetBioScale', scale: 1e9 }, 'invalid-value'],
    [{ type: 'DebugSetBioScale', scale: null }, 'no-change'],
    [{ type: 'DebugSetWorldScale', scale: 0.5 }, 'invalid-value'],
    [{ type: 'DebugSetWorldScale', scale: 601 }, 'invalid-value'],
    [{ type: 'DebugSetWorldScale', scale: null }, 'no-change'],
    [{ type: 'DebugSetPhase', phase: 'established' }, 'no-change'],
    [{ type: 'DebugSetPhase', phase: 'winter' } as unknown as Command, 'invalid-value'],
  ])('rejects %j with %s and changes nothing', (command, reason) => {
    const { state, sink, processor } = setup();
    processor.enqueue(command);
    processor.applyQueued(state, sink);
    expect(sink.events).toEqual([{ type: 'CommandRejected', command: command.type, reason }]);
    expect(state.time.phase).toBe('established');
    expect(state.time.bioScaleOverride).toBeNull();
    expect(state.time.worldScaleOverride).toBeNull();
  });

  it('rejects unknown command types, including prototype keys', () => {
    const { state, sink, processor } = setup();
    for (const type of ['LaunchRocket', 'constructor', 'toString']) {
      processor.enqueue({ type } as unknown as Command);
    }
    processor.applyQueued(state, sink);
    expect(sink.events.map((e) => e.type === 'CommandRejected' && e.reason)).toEqual([
      'unknown-command',
      'unknown-command',
      'unknown-command',
    ]);
  });

  it('requires a handler for every command type at compile time', () => {
    const { DebugSetPhase } = TIME_COMMAND_HANDLERS;
    // @ts-expect-error DebugSetBioScale has no handler
    const incomplete: CommandHandlers = { DebugSetPhase };
    expect(incomplete).toBeDefined();
  });
});
