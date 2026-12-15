import type { MadeObservation, ObservationId } from '@domain/progress/Observation';
import type { ObservationLog } from '@domain/progress/ObservationLog';

/** One place of the journal's observations. */
export interface ObservationPlaceInfo {
  /** The observation open here; null while the place waits. */
  readonly id: ObservationId | null;
  /** An empty place that is dealt anew only on a later garden day (one was made here today). */
  readonly waits: boolean;
}

/** The colony's observations (M2-07b), as the field journal reads them. */
export interface ObservationsInfo {
  readonly places: readonly ObservationPlaceInfo[];
  /** In the order they were made. */
  readonly made: readonly MadeObservation[];
  /** How many of them the player has not read yet. */
  readonly unseen: number;
  /** The day's swap is used up. */
  readonly swapped: boolean;
}

/** The garden day of a garden time (the model's dealer works it out from the calendar). */
export type ObservationDay = (worldMs: number) => number;

/** The observations as the port answers them: the same object while nothing changed. */
export class ObservationAnswers {
  readonly #dayOf: ObservationDay;
  #info: ObservationsInfo | null = null;
  #key = '';

  constructor(dayOf: ObservationDay) {
    this.#dayOf = dayOf;
  }

  info(log: ObservationLog, worldMs: number): ObservationsInfo {
    const today = this.#dayOf(worldMs);
    const places = log.slots.map((slot) => ({
      id: slot.id,
      waits: slot.id === null && slot.fromDay > today,
    }));
    const swapped = log.swapDay === today;
    const key = `${places.map((place) => `${place.id}:${place.waits}`).join()}|${log.made.length}|${log.unseen}|${swapped}`;
    if (this.#info && key === this.#key) return this.#info;
    this.#key = key;
    this.#info = { places, made: [...log.made], unseen: log.unseen, swapped };
    return this.#info;
  }
}
