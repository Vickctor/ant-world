import type { DomainEvent } from '@domain/core/DomainEvent';
import { EventBus } from '@domain/core/EventBus';
import { describe, expect, it } from 'vitest';

const rejected: DomainEvent = {
  type: 'CommandRejected',
  command: 'DebugSetPhase',
  reason: 'no-change',
};
const phaseChanged: DomainEvent = { type: 'PhaseChanged', from: 'founding', to: 'relocation' };

describe('EventBus', () => {
  it('queues on emit and delivers only on flush, in emission order', () => {
    const bus = new EventBus();
    const seen: string[] = [];
    bus.onAny((event) => seen.push(event.type));

    bus.emit(phaseChanged);
    bus.emit(rejected);
    expect(seen).toEqual([]);
    expect(bus.pending).toBe(2);

    bus.flush();
    expect(seen).toEqual(['PhaseChanged', 'CommandRejected']);
    expect(bus.pending).toBe(0);
  });

  it('delivers typed events only to handlers of that type, before catch-all handlers', () => {
    const bus = new EventBus();
    const order: string[] = [];
    bus.on('PhaseChanged', (event) => order.push(`typed:${event.to}`));
    bus.onAny((event) => order.push(`any:${event.type}`));
    bus.emit(rejected);
    bus.emit(phaseChanged);
    bus.flush();
    expect(order).toEqual(['any:CommandRejected', 'typed:relocation', 'any:PhaseChanged']);
  });

  it('stops delivering after unsubscribe', () => {
    const bus = new EventBus();
    let count = 0;
    const off = bus.on('PhaseChanged', () => {
      count++;
    });
    bus.emit(phaseChanged);
    bus.flush();
    off();
    bus.emit(phaseChanged);
    bus.flush();
    expect(count).toBe(1);
  });

  it('delivers events emitted by handlers in the same flush', () => {
    const bus = new EventBus();
    const seen: string[] = [];
    bus.on('PhaseChanged', () => bus.emit(rejected));
    bus.onAny((event) => seen.push(event.type));
    bus.emit(phaseChanged);
    bus.flush();
    expect(seen).toEqual(['PhaseChanged', 'CommandRejected']);
  });

  it('keeps delivering when a handler throws, then rethrows the first error', () => {
    const bus = new EventBus();
    const seen: string[] = [];
    bus.on('PhaseChanged', () => {
      throw new Error('first');
    });
    bus.on('CommandRejected', () => {
      throw new Error('second');
    });
    bus.onAny((event) => seen.push(event.type));
    bus.emit(phaseChanged);
    bus.emit(rejected);

    expect(() => bus.flush()).toThrow('first');
    expect(seen).toEqual(['PhaseChanged', 'CommandRejected']);
    expect(bus.pending).toBe(0);
  });

  it('refuses a nested flush', () => {
    const bus = new EventBus();
    bus.on('PhaseChanged', () => bus.flush());
    bus.emit(phaseChanged);
    expect(() => bus.flush()).toThrow(/not reentrant/);
  });

  it('stops a runaway flush instead of hanging', () => {
    const bus = new EventBus();
    bus.on('PhaseChanged', () => bus.emit(phaseChanged));
    bus.emit(phaseChanged);
    expect(() => bus.flush()).toThrow(/over 100000 events/);
    expect(bus.pending).toBe(0);
  });
});
