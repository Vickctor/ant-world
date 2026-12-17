import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { EntranceWatch } from './EntranceWatch';
import { endRescue } from './rescue';
import { autoOpenAt, type SealTimes } from './SealSystem';

export interface RescueParts {
  readonly watch: Pick<EntranceWatch, 'rainAhead'>;
  readonly times: Pick<SealTimes, 'autoOpenMs'>;
  /** How long a garden hour of weather is (ms). */
  readonly hourMs: number;
}

/**
 * Ends the rescue of the young (MS-07b) as the sealed entrance opens by itself: an hour after
 * the last rain since it began, or after it began if it did not rain; never while rain falls or
 * comes within the hour. Then each stage goes back where it belonged.
 */
export class RescueSystem implements SimSystem {
  readonly id = 'rescue';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #parts: RescueParts;

  constructor(parts: RescueParts) {
    this.#parts = parts;
  }

  update({ state, events }: SystemContext): void {
    const rescue = state.temporary?.rescue;
    if (!rescue || this.#parts.watch.rainAhead(state)) return;
    const now = state.clock.worldMs;
    const at = autoOpenAt(rescue.sinceMs, state.weather, now, this.#parts);
    if (at !== null && now >= at) endRescue(state, events);
  }
}
