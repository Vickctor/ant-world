import { TIME_BALANCE } from '@content/balance/time';
import type { Hashable, StateHasher } from '../core/StateHasher';
import type { GamePhase } from './GamePhase';
import { PHASE_TIME_POLICIES, type TimePolicy } from './TimePolicy';

/** Read-only view of the current time settings. */
export interface TimeView extends TimePolicy {
  readonly phase: GamePhase;
  /** Debug accelerator: replaces the phase's `bioScale` while set. */
  readonly bioScaleOverride: number | null;
  /** How fast the garden's time runs against the wall time: 1, or faster while debugging. */
  readonly worldScale: number;
  /** Debug world accelerator (M1-05); null runs the world at the wall time. */
  readonly worldScaleOverride: number | null;
}

export function isValidBioScaleOverride(scale: number): boolean {
  return Number.isFinite(scale) && scale > 0 && scale <= TIME_BALANCE.debug.maxBioScale;
}

export function isValidWorldScaleOverride(scale: number): boolean {
  return Number.isFinite(scale) && scale >= 1 && scale <= TIME_BALANCE.debug.maxWorldScale;
}

/** The current game phase and the effective time policy that follows from it. */
export class TimeController implements TimeView, Hashable {
  #phase: GamePhase;
  #bioScaleOverride: number | null = null;
  #worldScaleOverride: number | null = null;

  constructor(phase: GamePhase) {
    this.#phase = phase;
  }

  get phase(): GamePhase {
    return this.#phase;
  }

  get bioScaleOverride(): number | null {
    return this.#bioScaleOverride;
  }

  get bioScale(): number {
    return this.#bioScaleOverride ?? PHASE_TIME_POLICIES[this.#phase].bioScale;
  }

  get worldScaleOverride(): number | null {
    return this.#worldScaleOverride;
  }

  get worldScale(): number {
    return this.#worldScaleOverride ?? 1;
  }

  get offline(): TimePolicy['offline'] {
    return PHASE_TIME_POLICIES[this.#phase].offline;
  }

  /** Switches the phase and returns the previous one. */
  setPhase(phase: GamePhase): GamePhase {
    const previous = this.#phase;
    this.#phase = phase;
    return previous;
  }

  setBioScaleOverride(scale: number | null): void {
    if (scale !== null && !isValidBioScaleOverride(scale)) {
      throw new RangeError(`Invalid bioScale override: ${scale}`);
    }
    this.#bioScaleOverride = scale;
  }

  setWorldScaleOverride(scale: number | null): void {
    if (scale !== null && !isValidWorldScaleOverride(scale)) {
      throw new RangeError(`Invalid worldScale override: ${scale}`);
    }
    this.#worldScaleOverride = scale;
  }

  hashInto(hasher: StateHasher): void {
    hasher
      .string(this.#phase)
      .bool(this.#bioScaleOverride !== null)
      .float64(this.#bioScaleOverride ?? 0)
      .bool(this.#worldScaleOverride !== null)
      .float64(this.#worldScaleOverride ?? 0);
  }
}
