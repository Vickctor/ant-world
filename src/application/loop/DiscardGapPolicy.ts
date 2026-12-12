import type { EpochMs } from '@domain/core/units';
import type { GapPolicy } from './GapPolicy';

/** Placeholder until the catch-up run (M2-05): drops the time, but keeps a record for the debug panel. */
export class DiscardGapPolicy implements GapPolicy {
  #count = 0;
  #lastGapMs = 0;
  #totalMs = 0;

  get count(): number {
    return this.#count;
  }

  get lastGapMs(): number {
    return this.#lastGapMs;
  }

  get totalMs(): number {
    return this.#totalMs;
  }

  handle(gapMs: number, _nowWall: EpochMs): void {
    this.#count += 1;
    this.#lastGapMs = gapMs;
    this.#totalMs += gapMs;
  }
}
