import type { AphidTending } from '../world/AphidSystem';

/**
 * Who tends the garden's aphids now (M2-05, ADR-0037), for the aphids' own system: the walking
 * ants, or the time-away labour while a catch-up runs.
 */
export class TendingSwitch implements AphidTending {
  readonly #live: AphidTending;
  #source: AphidTending;

  constructor(live: AphidTending) {
    this.#live = live;
    this.#source = live;
  }

  /** The time-away labour while catching up; null: the walking ants again. */
  use(away: AphidTending | null): void {
    this.#source = away ?? this.#live;
  }

  tendersAt(plant: number): number {
    return this.#source.tendersAt(plant);
  }
}
