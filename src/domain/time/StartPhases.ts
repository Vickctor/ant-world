import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import type { GamePhase } from './GamePhase';

/**
 * A founding's phases (M10-09, ADR-0139): the landing gives way to the founding after
 * `landingMs`, and the founding to the established colony when its first workers have hatched.
 * A colony that was given workers (the debug panel's phases) stays where it was put.
 */
export class StartPhases implements SimSystem {
  readonly id = 'startPhases';
  readonly periodMs = 1_000;
  readonly #landingMs: number;

  constructor(landingMs: number) {
    this.#landingMs = landingMs;
  }

  update({ state, events }: SystemContext): void {
    const to = this.#next(state);
    if (!to) return;
    const from = state.time.setPhase(to);
    events.emit({ type: 'PhaseChanged', from, to });
  }

  #next({ time, clock, colony }: SimState): GamePhase | null {
    if (time.phase === 'landing') return clock.simMs >= this.#landingMs ? 'founding' : null;
    if (time.phase !== 'founding' || !colony) return null;
    const hatched = colony.record.hatched;
    return hatched > 0 && hatched >= colony.workers ? 'established' : null;
  }
}
