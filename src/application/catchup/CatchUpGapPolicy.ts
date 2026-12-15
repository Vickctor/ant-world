import type { EpochMs } from '@domain/core/units';
import type { GapPolicy } from '../loop/GapPolicy';
import type { WallClock } from '../ports/WallClock';
import type { AwayDriver } from './AwayDriver';
import type { AwayJournal } from './AwayJournal';
import { type CatchUpPlan, type CatchUpSteps, planCatchUp } from './CatchUpPlan';
import { CatchUpRun } from './CatchUpRun';

/** How a catch-up runs (content/balance/away.ts). */
export interface CatchUpBalance {
  readonly steps: CatchUpSteps;
  readonly run: {
    /** A slice of a frame (ms of the machine). */
    readonly sliceMs: number;
    /** A catch-up shows its progress after this long. */
    readonly progressAfterMs: number;
  };
}

export interface CatchUpDeps {
  readonly driver: AwayDriver;
  readonly clock: WallClock;
  readonly journal: AwayJournal;
  readonly balance: CatchUpBalance;
  /** A live step's length (ms). */
  readonly liveStepMs: number;
  /** After every catch-up: the game is saved as it stands now. */
  readonly onDone: (plan: CatchUpPlan) => void;
}

/** The last catch-up, for the debug panel. */
export interface CatchUpReport {
  readonly plan: CatchUpPlan;
  /** The time worked on it (ms of the machine), and in how many slices. */
  readonly workMs: number;
  readonly slices: number;
}

/**
 * Catches an absence up (M2-05, ADR-0037; docs/ARCHITECTURE.md "Réskezelés és távollét"):
 * from where the model stands to the wall time the absence ended. While the phase does not let
 * the colony live through an absence (landing, founding), the time is let go, as before. An
 * absence that comes while one is caught up is caught up after it.
 */
export class CatchUpGapPolicy implements GapPolicy {
  readonly #deps: CatchUpDeps;
  #run: CatchUpRun | null = null;
  #wantedWall = 0;
  #startedAt = 0;
  #last: CatchUpReport | null = null;
  #gaps = 0;
  #lastGapMs = 0;
  #discardedMs = 0;
  #droppedMs = 0;

  constructor(deps: CatchUpDeps) {
    this.#deps = deps;
  }

  get busy(): boolean {
    return this.#run !== null;
  }

  /** How many absences came, and how long the last one was (ms). */
  get count(): number {
    return this.#gaps;
  }

  get lastGapMs(): number {
    return this.#lastGapMs;
  }

  /** Time let go: absences in a phase that does not live through them, and slow frames. */
  get discardedMs(): number {
    return this.#discardedMs;
  }

  get droppedMs(): number {
    return this.#droppedMs;
  }

  get last(): CatchUpReport | null {
    return this.#last;
  }

  /** The running catch-up, once it has run long enough to show; null otherwise. */
  get showing(): CatchUpRun | null {
    const run = this.#run;
    if (!run) return null;
    const ranMs = this.#deps.clock.monotonicMs() - this.#startedAt;
    return ranMs >= this.#deps.balance.run.progressAfterMs ? run : null;
  }

  handle(gapMs: number, nowWall: EpochMs): void {
    this.#gaps += 1;
    this.#lastGapMs = gapMs;
    this.#wantedWall = Math.max(this.#wantedWall, nowWall);
    if (this.#run === null) this.#begin();
  }

  drop(lateMs: number): void {
    this.#droppedMs += lateMs;
  }

  work(): void {
    const run = this.#run;
    if (!run) return;
    run.advance(this.#deps.balance.run.sliceMs);
    if (!run.finished) return;
    this.#run = null;
    this.#last = { plan: run.plan, workMs: run.workMs, slices: run.slices };
    if (run.plan.mode === 'away') this.#deps.journal.close(run.plan);
    this.#deps.onDone(run.plan);
    // An absence that came while this one was caught up.
    if (this.#wantedWall > this.#deps.driver.wallMs) this.#begin();
  }

  #begin(): void {
    const { driver, journal, clock, balance, liveStepMs } = this.#deps;
    const from = driver.wallMs;
    if (!driver.simulated || from === 0) {
      this.#discardedMs += from === 0 ? 0 : Math.max(0, this.#wantedWall - from);
      this.#wantedWall = 0;
      return;
    }
    const plan = planCatchUp(from, this.#wantedWall, driver.maxAwayMs, balance.steps, liveStepMs);
    if (!plan) return;
    if (plan.mode === 'away') journal.open(plan);
    this.#run = new CatchUpRun(plan, driver, journal, clock);
    this.#startedAt = clock.monotonicMs();
  }
}
