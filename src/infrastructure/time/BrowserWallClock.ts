import type { WallClock } from '@application/ports/WallClock';
import { type EpochMs, epochMs } from '@domain/core/units';

/** The browser's clocks: `Date.now` for wall time, `performance.now` for frame timing. */
export class BrowserWallClock implements WallClock {
  nowEpochMs(): EpochMs {
    return epochMs(Date.now());
  }

  monotonicMs(): number {
    return performance.now();
  }
}
