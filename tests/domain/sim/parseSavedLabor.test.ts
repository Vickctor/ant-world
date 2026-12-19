import { JOB_KINDS } from '@domain/labor/WorkKind';
import { parseLabor } from '@domain/sim/parseSavedLabor';
import { SaveFormatError } from '@domain/sim/saveFields';
import { describe, expect, it } from 'vitest';

/** The save's work, as `parseLabor` reads it. */
function labor(slots: number) {
  const trips = Object.fromEntries(JOB_KINDS.map((kind) => [kind, { meanMs: 0, count: 0 }]));
  return { nextJobId: 2, jobs: [{ id: 1, kind: 'tendAphids', target: 0, slots }], trips, ants: [] };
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
});
