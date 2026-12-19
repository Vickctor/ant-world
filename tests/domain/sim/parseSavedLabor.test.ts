import { JOB_KINDS } from '@domain/labor/WorkKind';
import { parseLabor } from '@domain/sim/parseSavedLabor';
import { SaveFormatError } from '@domain/sim/saveFields';
import { describe, expect, it } from 'vitest';

/** The save's work, as `parseLabor` reads it. */
function labor(slots: number) {
  const trips = Object.fromEntries(JOB_KINDS.map((kind) => [kind, { meanMs: 0, count: 0 }]));
  const jobs = [{ id: 1, kind: 'tendAphids', target: 0, slots }];
  return { nextJobId: 2, jobs, trips, ants: [], fine: [{ region: 822, usedMs: 5 }] };
}

describe('parseLabor', () => {
  it('loads a job left with no places, as the model leaves one when the aphids are gone', () => {
    expect(parseLabor(labor(0))?.jobs).toEqual([
      { id: 1, kind: 'tendAphids', target: 0, slots: 0 },
    ]);
  });

  it('still refuses places that are no whole number', () => {
    expect(() => parseLabor(labor(-1))).toThrow(SaveFormatError);
    expect(() => parseLabor(labor(1.5))).toThrow(SaveFormatError);
  });

  it('loads the fine grids lent to the forest, and refuses a region below −1', () => {
    expect(parseLabor(labor(1))?.fine).toEqual([{ region: 822, usedMs: 5 }]);
    expect(() => parseLabor({ ...labor(1), fine: [{ region: -2, usedMs: 0 }] })).toThrow(
      SaveFormatError,
    );
  });
});
