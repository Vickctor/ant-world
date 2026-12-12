import type { DomainEvent, DomainEventOf, DomainEventType, EventSink } from './DomainEvent';

export type Unsubscribe = () => void;

type AnyHandler = (event: DomainEvent) => void;

/** A flush that keeps producing events is a bug (two handlers feeding each other). */
const MAX_EVENTS_PER_FLUSH = 100_000;

/**
 * Typed publish/subscribe for domain events.
 *
 * `emit` only queues: the model can emit in the middle of a tick without listeners
 * observing a half-updated state. The owner of the bus calls `flush` after stepping, and
 * the events are delivered in emission order.
 */
export class EventBus implements EventSink {
  readonly #queue: DomainEvent[] = [];
  readonly #byType = new Map<DomainEventType, Set<AnyHandler>>();
  readonly #any = new Set<AnyHandler>();
  #flushing = false;

  emit(event: DomainEvent): void {
    this.#queue.push(event);
  }

  /** Number of queued, not yet delivered events. */
  get pending(): number {
    return this.#queue.length;
  }

  on<K extends DomainEventType>(type: K, handler: (event: DomainEventOf<K>) => void): Unsubscribe {
    let handlers = this.#byType.get(type);
    if (!handlers) {
      handlers = new Set();
      this.#byType.set(type, handlers);
    }
    // Safe widening: this set only ever receives events whose type is K.
    const widened = handler as AnyHandler;
    handlers.add(widened);
    const set = handlers;
    return () => {
      set.delete(widened);
    };
  }

  /** Receives every event, after the type-specific handlers (journals, logging). */
  onAny(handler: AnyHandler): Unsubscribe {
    this.#any.add(handler);
    return () => {
      this.#any.delete(handler);
    };
  }

  /**
   * Delivers the queued events in emission order. Events emitted by handlers are
   * delivered in the same flush. A throwing handler does not stop the others: the
   * remaining handlers and events still run, and the first error is rethrown at the end.
   */
  flush(): void {
    if (this.#flushing) {
      throw new Error('EventBus.flush is not reentrant');
    }
    this.#flushing = true;
    let failure: { error: unknown } | null = null;
    try {
      for (let i = 0; i < this.#queue.length; i++) {
        if (i >= MAX_EVENTS_PER_FLUSH) {
          throw new Error(`EventBus.flush delivered over ${MAX_EVENTS_PER_FLUSH} events`);
        }
        const event = this.#queue[i];
        if (event === undefined) {
          continue;
        }
        const handlers = this.#byType.get(event.type);
        if (handlers) {
          for (const handler of handlers) {
            failure = deliver(handler, event, failure);
          }
        }
        for (const handler of this.#any) {
          failure = deliver(handler, event, failure);
        }
      }
    } finally {
      this.#queue.length = 0;
      this.#flushing = false;
    }
    if (failure) {
      throw failure.error;
    }
  }
}

function deliver(
  handler: AnyHandler,
  event: DomainEvent,
  failure: { error: unknown } | null,
): { error: unknown } | null {
  try {
    handler(event);
    return failure;
  } catch (error) {
    return failure ?? { error };
  }
}
