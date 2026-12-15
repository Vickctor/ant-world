import type { DomainEvent, DomainEventType } from '@domain/core/DomainEvent';
import type { AwayJournal } from './AwayJournal';
import type { CatchUpPlan } from './CatchUpPlan';

/** The events of the last long absence, counted by kind (the debug panel's). */
export class AwayTally implements AwayJournal {
  readonly #counts = new Map<DomainEventType, number>();

  /** How many events of `type` the last absence had. */
  count(type: DomainEventType): number {
    return this.#counts.get(type) ?? 0;
  }

  open(_plan: CatchUpPlan): void {
    this.#counts.clear();
  }

  emit(event: DomainEvent): void {
    this.#counts.set(event.type, (this.#counts.get(event.type) ?? 0) + 1);
  }

  close(_plan: CatchUpPlan): void {}
}
