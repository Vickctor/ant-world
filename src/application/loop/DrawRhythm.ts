/** Frame gaps longer than this (ms) are a pause, not the display's pace. */
const PAUSE_MS = 100;
/** How quickly the measured pace follows the display's (share per frame). */
const FOLLOW = 0.05;
/** Two frames of a 120 Hz display make one of 60 Hz, even when they come a little late. */
const SLACK = 1.03;

/**
 * Leaves out whole frames of a fast display (ADR-0120), always the same number of them, so the
 * movement stays even: a 120 Hz display draws every second frame, one of 75 Hz every frame.
 */
export class DrawRhythm {
  #last = Number.NaN;
  /** The display's own pace (ms between two frames). */
  #paceMs = 1_000 / 60;
  #skipped = 0;

  /** Whether the display's frame at `nowMs` is drawn, with `budgetMs` between two; 0: all are. */
  due(nowMs: number, budgetMs: number): boolean {
    const gap = nowMs - this.#last;
    this.#last = nowMs;
    if (gap > 0 && gap < PAUSE_MS) this.#paceMs += (gap - this.#paceMs) * FOLLOW;
    const every = Math.max(1, Math.floor((budgetMs * SLACK) / this.#paceMs));
    if (++this.#skipped < every) return false;
    this.#skipped = 0;
    return true;
  }
}
