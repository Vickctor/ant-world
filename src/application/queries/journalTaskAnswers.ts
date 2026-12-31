import type { Sighting } from '@domain/progress/Sighting';
import type { SightingLog } from '@domain/progress/SightingLog';
import type { Simulation } from '@domain/sim/Simulation';
import { MissionAnswers, type MissionsInfo } from './missionAnswers';
import {
  ObservationAnswers,
  type ObservationDay,
  type ObservationsInfo,
} from './observationAnswers';

/** The animals and scenes the player has watched (MV-06), as the journal reads them. */
export interface SightingsInfo {
  /** In the order they were made. */
  readonly made: readonly Sighting[];
  /** How many of them the player has not read about yet. */
  readonly unseen: number;
}

/** What the field journal's pages ask for. */
export type JournalQuery =
  | ('Observations' | 'Sightings' | 'Missions')
  | ('Stamps' | 'Year' | 'Absence' | 'Chronicle' | 'Gauges');

/** The journal's tasks: the observations (M2-07b), the missions (MS-22a), the watched (MV-06). */
export class JournalTaskAnswers {
  readonly #observations: ObservationAnswers;
  readonly #missions = new MissionAnswers();
  /** The same object while nothing changed. */
  #sightings: SightingsInfo | null = null;

  /** `dayOf`: the garden day of a garden time; without it UTC days. */
  constructor(dayOf: ObservationDay | null) {
    this.#observations = new ObservationAnswers(
      dayOf ?? ((worldMs) => Math.floor(worldMs / 86_400_000)),
    );
  }

  info(
    type: 'Observations' | 'Sightings' | 'Missions',
    sim: Simulation,
  ): ObservationsInfo | SightingsInfo | MissionsInfo | null {
    if (type === 'Sightings') return sim.sightings && this.#watched(sim.sightings);
    const { observations, missions, colony, clock } = sim;
    if (type === 'Observations') {
      return observations ? this.#observations.info(observations, clock.worldMs) : null;
    }
    return missions && colony
      ? this.#missions.info(
          missions,
          colony.projects,
          clock.worldMs,
          colony.population.countBy('worker'),
        )
      : null;
  }

  #watched({ made, unseen }: SightingLog): SightingsInfo {
    const last = this.#sightings;
    if (last?.made.length === made.length && last.unseen === unseen) return last;
    this.#sightings = { made: [...made], unseen };
    return this.#sightings;
  }
}
