import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import { OBSERVATION_STREAM, type ObservationDealer } from './ObservationDealer';

/**
 * Keeps the journal's observation places filled (M2-07b, ADR-0042): every second, live and in
 * a catch-up alike, an empty place whose day has come gets a possible observation. Only the
 * player makes them (`RecordObservation`), so they have no time-away pair.
 */
export class ObservationSystem implements SimSystem {
  readonly id = 'observations';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #dealer: ObservationDealer;

  constructor(dealer: ObservationDealer) {
    this.#dealer = dealer;
  }

  update(context: SystemContext): void {
    const { state } = context;
    const log = state.observations;
    if (!log || !state.colony || state.colony.population.size === 0) return;
    this.#dealer.deal(state, log, state.rng.stream(OBSERVATION_STREAM));
  }
}
