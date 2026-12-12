import type { Hashable, StateHasher } from '../core/StateHasher';
import { type BioMs, bioMs, type EpochMs, epochMs, type SimMs, simMs } from '../core/units';

/** Read-only view of the simulation clock. */
export interface GameClockView {
  /** Number of steps taken. */
  readonly tick: number;
  /** Motion time; 1:1 with real time while playing live. */
  readonly simMs: SimMs;
  /** Biological time; advances `bioScale` times faster than motion time. */
  readonly bioMs: BioMs;
  /** Wall-clock timestamp of the last simulated step (0 before the first step). */
  readonly wallMs: EpochMs;
}

/**
 * The model's clock. It never reads a real clock: the caller hands over the step length,
 * the biological scale and the wall timestamp of every step.
 */
export class GameClock implements GameClockView, Hashable {
  #tick = 0;
  #simMs = 0;
  #bioMs = 0;
  #wallMs = 0;

  get tick(): number {
    return this.#tick;
  }

  get simMs(): SimMs {
    return simMs(this.#simMs);
  }

  get bioMs(): BioMs {
    return bioMs(this.#bioMs);
  }

  get wallMs(): EpochMs {
    return epochMs(this.#wallMs);
  }

  /** One step: motion time by `dtSim`, biological time by `dtSim × bioScale`. */
  advance(dtSim: SimMs, bioScale: number, wallMs: EpochMs): void {
    if (!(dtSim > 0) || !Number.isFinite(dtSim)) {
      throw new RangeError(`Step length must be positive and finite, got ${dtSim}`);
    }
    if (!(bioScale >= 0) || !Number.isFinite(bioScale)) {
      throw new RangeError(`bioScale must be non-negative and finite, got ${bioScale}`);
    }
    if (!Number.isFinite(wallMs)) {
      throw new RangeError(`Wall timestamp must be finite, got ${wallMs}`);
    }
    this.#tick += 1;
    this.#simMs += dtSim;
    this.#bioMs += dtSim * bioScale;
    this.#wallMs = wallMs;
  }

  hashInto(hasher: StateHasher): void {
    hasher.float64(this.#tick).float64(this.#simMs).float64(this.#bioMs).float64(this.#wallMs);
  }
}
