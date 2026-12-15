import type { EventSink } from '@domain/core/DomainEvent';
import type { CatchUpPlan } from './CatchUpPlan';

/**
 * Where a long absence's events go instead of the live bus (M2-05, ADR-0037): the summary of
 * what happened while the player was away (M2-06) is written from it.
 */
export interface AwayJournal extends EventSink {
  /** A long absence begins to be caught up, from the model as it stands now. */
  open(plan: CatchUpPlan): void;
  /** It has been caught up: the model stands at its end. */
  close(plan: CatchUpPlan): void;
}
