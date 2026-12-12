import type { RejectionCode } from '../sim/Command';
import type { GamePhase } from '../time/GamePhase';

/**
 * Discrete facts the model reports (hatched, died, new chamber…). They carry codes and
 * parameters, never display text: the UI turns them into Hungarian sentences.
 * Continuous values (meters, counts) are queried, not streamed as events.
 */
export type DomainEvent =
  | {
      readonly type: 'CommandRejected';
      /** The rejected command's `type`; a string because unknown commands are reported too. */
      readonly command: string;
      readonly reason: RejectionCode;
    }
  | { readonly type: 'PhaseChanged'; readonly from: GamePhase; readonly to: GamePhase };

export type DomainEventType = DomainEvent['type'];

export type DomainEventOf<K extends DomainEventType> = Extract<DomainEvent, { readonly type: K }>;

/** Where the model writes its events: the live event bus, or the away journal during catch-up. */
export interface EventSink {
  emit(event: DomainEvent): void;
}
