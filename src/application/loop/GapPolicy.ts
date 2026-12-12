import type { EpochMs } from '@domain/core/units';

/**
 * Decides what happens to time the loop could not simulate live: a hidden tab, a sleeping
 * machine, or frames too slow to keep up. From M2-05 the catch-up run simulates it
 * (respecting `offline: 'frozen'` and the difficulty's cap); until then it is discarded.
 */
export interface GapPolicy {
  handle(gapMs: number, nowWall: EpochMs): void;
}
