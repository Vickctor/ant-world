import type { GapPolicy } from '../loop/GapPolicy';
import type { TimeKeeper } from '../loop/TimeKeeper';

const MS_PER_MINUTE = 60_000;

/**
 * The debug panel's absences (M2-05): a jump forward in time, caught up as if the player had
 * been away. The game's wall time stays ahead of the machine's clock afterwards.
 */
export class AwayDebugController {
  readonly #time: TimeKeeper;
  readonly #gaps: GapPolicy;

  constructor(time: TimeKeeper, gaps: GapPolicy) {
    this.#time = time;
    this.#gaps = gaps;
  }

  /** As if the player came back `minutes` later. */
  jump(minutes: number): void {
    const ms = minutes * MS_PER_MINUTE;
    this.#time.jump(ms);
    this.#gaps.handle(ms, this.#time.wallNow);
  }
}
