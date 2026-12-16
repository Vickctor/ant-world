import type { EventSink } from '@domain/core/DomainEvent';
import type { EpochMs } from '@domain/core/units';
import type { SimulationDriver } from '../SimulationDriver';

/** What a catch-up drives (M2-05, ADR-0037): the model, live or away. */
export interface AwayDriver {
  /** The model's own wall time: where an absence begins; 0 before its first step. */
  readonly wallMs: number;
  /** The colony lives through an absence now (the phase's `offline: 'simulated'`). */
  readonly simulated: boolean;
  /** How much of an absence the colony lives (the difficulty's cap, ms); null: all of it. */
  readonly maxAwayMs: number | null;
  /** Live steps, for a short absence: every ant goes on where it would have been. */
  readonly live: Omit<SimulationDriver, 'hold'>;
  /** A long absence begins: the time-away labour stands in for the walking ants. */
  begin(): void;
  /** The part beyond the cap, up to `wallMs`: the colony rests, the garden goes on. */
  rest(wallMs: EpochMs, events: EventSink): void;
  /** `dtMs` of the absence at once, ending at `wallMs`. */
  step(wallMs: EpochMs, dtMs: number, events: EventSink): void;
  /** The absence is over: the ants are put back where their work had them. */
  end(): void;
}
