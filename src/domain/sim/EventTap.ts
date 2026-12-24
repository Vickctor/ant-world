import type { EventSink } from '../core/DomainEvent';
import type { SimState } from './SimState';

/** Reads the model's events on their way to where they go (the chronicle, the missions). */
export interface EventTap {
  /** The sink for one step: `state`'s events, passed on to `inner`. */
  through(state: SimState, inner: EventSink): EventSink;
}
