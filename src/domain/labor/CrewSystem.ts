import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';

/**
 * Keeps the player's split at the colony's headcount (MS-01b, ADR-0062): after the rules, so
 * the workers hatched and lost in the step are counted. The same live and in the time away.
 */
export class CrewSystem implements SimSystem {
  readonly id = 'crew';
  readonly periodMs = ECONOMY_PERIOD_MS;

  update({ state }: SystemContext): void {
    if (state.colony) state.shares?.fit(state.colony.population.countBy('worker'));
  }
}
