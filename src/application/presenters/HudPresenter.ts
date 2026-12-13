import { MS_PER_DAY } from '@domain/core/units';
import type { GamePhase } from '@domain/time/GamePhase';
import { PHASE_TIME_POLICIES } from '@domain/time/TimePolicy';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

export interface HudViewModel {
  readonly phase: GamePhase;
  /** The colony's biological age in days, counted from 1. */
  readonly colonyDay: number;
  /** Biology runs faster than the normal game tempo (founding, debug accelerator). */
  readonly accelerated: boolean;
  readonly bioScale: number;
}

/** The colony HUD's data. Meters join in M1-04. */
export class HudPresenter extends Presenter<HudViewModel> {
  readonly #port: SimulationPort;

  constructor(port: SimulationPort) {
    super(HudPresenter.#build(port));
    this.#port = port;
  }

  protected compute(): HudViewModel {
    return HudPresenter.#build(this.#port);
  }

  static #build(port: SimulationPort): HudViewModel {
    const time = port.query({ type: 'Time' });
    return {
      phase: time.phase,
      colonyDay: Math.floor(time.bioMs / MS_PER_DAY) + 1,
      accelerated: time.bioScale > PHASE_TIME_POLICIES.established.bioScale,
      bioScale: time.bioScale,
    };
  }
}
