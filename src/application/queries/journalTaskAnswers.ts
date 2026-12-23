import type { Simulation } from '@domain/sim/Simulation';
import { MissionAnswers, type MissionsInfo } from './missionAnswers';
import {
  ObservationAnswers,
  type ObservationDay,
  type ObservationsInfo,
} from './observationAnswers';

/** The journal's tasks: the observations (M2-07b) and the missions (MS-22a). */
export class JournalTaskAnswers {
  readonly #observations: ObservationAnswers;
  readonly #missions = new MissionAnswers();

  /** `dayOf`: the garden day of a garden time; without it UTC days. */
  constructor(dayOf: ObservationDay | null) {
    this.#observations = new ObservationAnswers(
      dayOf ?? ((worldMs) => Math.floor(worldMs / 86_400_000)),
    );
  }

  info(type: 'Observations' | 'Missions', sim: Simulation): ObservationsInfo | MissionsInfo | null {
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
}
