import { NEED_KINDS, type NeedKind } from '../colony/NeedsEvaluator';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { GaugeThresholds } from './GaugeWatch';

/** A gauge's value now (0..100), as the colony card shows it; allocates nothing. */
export type GaugeReading = (state: SimState, kind: NeedKind) => number;

/**
 * Reads the colony's five gauges every second, live and in a catch-up alike (M2-07e,
 * ADR-0045), and keeps their levels in the chronicle's `GaugeWatch`.
 */
export class GaugeSystem implements SimSystem {
  readonly id = 'gauges';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #read: GaugeReading;
  readonly #thresholds: GaugeThresholds;

  constructor(read: GaugeReading, thresholds: GaugeThresholds) {
    this.#read = read;
    this.#thresholds = thresholds;
  }

  update({ state }: SystemContext): void {
    const colony = state.colony;
    if (!colony || colony.population.size === 0) return;
    const gauges = state.chronicle.gauges;
    const worldMs = state.clock.worldMs;
    for (let k = 0; k < NEED_KINDS.length; k++) {
      const kind = NEED_KINDS[k] as NeedKind;
      gauges.observe(k, this.#read(state, kind), worldMs, this.#thresholds);
    }
    gauges.settle();
  }
}
