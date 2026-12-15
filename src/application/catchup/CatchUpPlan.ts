/** How a catch-up is cut (content/balance/away.ts `steps`). */
export interface CatchUpSteps {
  readonly minStepMs: number;
  readonly maxSteps: number;
  readonly replayMaxMs: number;
}

/**
 * How an absence is caught up (M2-05, ADR-0037):
 * - `replay`: a short one with live steps, every ant where it would have been;
 * - `away`: a long one in long steps, the time-away labour standing in for the ants; the
 *   part beyond the difficulty's cap first, with the colony resting.
 */
export interface CatchUpPlan {
  readonly mode: 'replay' | 'away';
  readonly fromWall: number;
  readonly toWall: number;
  /** Until here the colony rests (the part beyond the cap); from here it lives. */
  readonly liveFrom: number;
  /** How many steps the lived part takes, and how long each is (the last may be shorter). */
  readonly steps: number;
  readonly stepMs: number;
}

/**
 * Plans the catch-up of the wall time from `fromWall` to `toWall`; null when there is none.
 * `liveStepMs`: a live step's length (20 ms).
 */
export function planCatchUp(
  fromWall: number,
  toWall: number,
  maxAwayMs: number | null,
  balance: CatchUpSteps,
  liveStepMs: number,
): CatchUpPlan | null {
  const span = toWall - fromWall;
  if (!(span > 0)) return null;
  if (span <= balance.replayMaxMs) {
    const steps = Math.floor(span / liveStepMs);
    if (steps === 0) return null;
    return { mode: 'replay', fromWall, toWall, liveFrom: fromWall, steps, stepMs: liveStepMs };
  }
  const lived = maxAwayMs === null ? span : Math.min(span, maxAwayMs);
  const stepMs = Math.max(balance.minStepMs, lived / balance.maxSteps);
  return {
    mode: 'away',
    fromWall,
    toWall,
    liveFrom: toWall - lived,
    steps: Math.ceil(lived / stepMs),
    stepMs,
  };
}
