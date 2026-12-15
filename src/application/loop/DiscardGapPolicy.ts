import type { EpochMs } from '@domain/core/units';
import type { GapPolicy } from './GapPolicy';

/**
 * Lets every gap go, but keeps a record of them: for the measuring scenes and the tests that
 * want no catch-up (M0–M2-04 played every game this way).
 */
export class DiscardGapPolicy implements GapPolicy {
  readonly busy = false;
  #count = 0;
  #lastGapMs = 0;
  #totalMs = 0;
  #droppedMs = 0;

  get count(): number {
    return this.#count;
  }

  get lastGapMs(): number {
    return this.#lastGapMs;
  }

  get totalMs(): number {
    return this.#totalMs;
  }

  /** Time let go because the frames were too slow (ms). */
  get droppedMs(): number {
    return this.#droppedMs;
  }

  handle(gapMs: number, _nowWall: EpochMs): void {
    this.#count += 1;
    this.#lastGapMs = gapMs;
    this.#totalMs += gapMs;
  }

  drop(lateMs: number): void {
    this.#droppedMs += lateMs;
  }

  work(): void {}
}
