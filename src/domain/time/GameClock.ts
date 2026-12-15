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
  /**
   * The garden's time (M1-05): the wall time, unless the debug panel runs the world faster.
   * The random world's slots (food, later weather) and food spoiling follow it.
   */
  readonly worldMs: EpochMs;
}

/** The clock as plain data, for the save. */
export interface GameClockState {
  readonly tick: number;
  readonly simMs: number;
  readonly bioMs: number;
  readonly wallMs: number;
  readonly worldMs: number;
}

/**
 * The model's clock. It never reads a real clock: the caller hands over the step length,
 * the biological scale and the wall timestamp of every step.
 *
 * The wall timestamps never run backwards: the TimeKeeper hands over the game's wall time,
 * which keeps going forward when the machine's clock is turned back (ADR-0018). So time slots
 * of the random world are never drawn twice.
 */
export class GameClock implements GameClockView, Hashable {
  #tick = 0;
  #simMs = 0;
  #bioMs = 0;
  #wallMs = 0;
  #worldMs = 0;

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

  get worldMs(): EpochMs {
    return epochMs(this.#worldMs);
  }

  /**
   * One step: motion time by `dtSim`, biological time by `dtSim × bioScale`, and the world's
   * time by the wall time since the last step × `worldScale` (it starts at the first wall time).
   */
  advance(dtSim: SimMs, bioScale: number, wallMs: EpochMs, worldScale = 1): void {
    if (!(dtSim > 0) || !Number.isFinite(dtSim)) {
      throw new RangeError(`Step length must be positive and finite, got ${dtSim}`);
    }
    if (!(bioScale >= 0) || !Number.isFinite(bioScale)) {
      throw new RangeError(`bioScale must be non-negative and finite, got ${bioScale}`);
    }
    if (!Number.isFinite(wallMs)) {
      throw new RangeError(`Wall timestamp must be finite, got ${wallMs}`);
    }
    if (wallMs < this.#wallMs) {
      throw new RangeError(`Wall time must not run backwards: ${wallMs} < ${this.#wallMs}`);
    }
    if (!(worldScale >= 1) || !Number.isFinite(worldScale)) {
      throw new RangeError(`worldScale must be at least 1 and finite, got ${worldScale}`);
    }
    this.#worldMs =
      this.#worldMs === 0 ? wallMs : this.#worldMs + (wallMs - this.#wallMs) * worldScale;
    this.#tick += 1;
    this.#simMs += dtSim;
    this.#bioMs += dtSim * bioScale;
    this.#wallMs = wallMs;
  }

  /**
   * Time the colony rested through (M2-05, ADR-0037): the wall and the world's time move on to
   * `wallMs`, motion and biological time stand still, and no step is counted.
   */
  rest(wallMs: EpochMs, worldScale = 1): void {
    if (!Number.isFinite(wallMs) || wallMs < this.#wallMs) {
      throw new RangeError(`Wall time must not run backwards: ${wallMs} < ${this.#wallMs}`);
    }
    if (!(worldScale >= 1) || !Number.isFinite(worldScale)) {
      throw new RangeError(`worldScale must be at least 1 and finite, got ${worldScale}`);
    }
    if (this.#worldMs !== 0) this.#worldMs += (wallMs - this.#wallMs) * worldScale;
    this.#wallMs = wallMs;
  }

  state(): GameClockState {
    return {
      tick: this.#tick,
      simMs: this.#simMs,
      bioMs: this.#bioMs,
      wallMs: this.#wallMs,
      worldMs: this.#worldMs,
    };
  }

  /** Puts the clock where a save left it; the save was validated before. */
  restore(state: GameClockState): void {
    const { tick, simMs, bioMs, wallMs, worldMs } = state;
    if (!Number.isInteger(tick) || tick < 0) {
      throw new RangeError(`Tick must be a non-negative integer, got ${tick}`);
    }
    if (![simMs, bioMs, wallMs, worldMs].every((value) => Number.isFinite(value) && value >= 0)) {
      throw new RangeError('Clock times must be finite and non-negative');
    }
    if (worldMs < wallMs) throw new RangeError('The world cannot be behind the wall time');
    this.#tick = tick;
    this.#simMs = simMs;
    this.#bioMs = bioMs;
    this.#wallMs = wallMs;
    this.#worldMs = worldMs;
  }

  hashInto(hasher: StateHasher): void {
    hasher
      .float64(this.#tick)
      .float64(this.#simMs)
      .float64(this.#bioMs)
      .float64(this.#wallMs)
      .float64(this.#worldMs);
  }
}
