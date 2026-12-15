import { NEED_KINDS } from '@domain/colony/NeedsEvaluator';
import { GaugeWatch } from '@domain/journal/GaugeWatch';
import { helpOf } from '@domain/labor/helpOf';
import { describe, expect, it } from 'vitest';

type Level = 'fine' | 'watch' | 'trouble' | 'urgent';

/** Gauges at `levels`, the others fine. */
function gauges(levels: Partial<Record<(typeof NEED_KINDS)[number], Level>>): GaugeWatch {
  return new GaugeWatch(
    NEED_KINDS.map((kind) => ({ kind, level: levels[kind] ?? 'fine', since: 0, worse: false })),
  );
}

describe('helpOf', () => {
  it('asks nothing before the meters are read, or while none is urgent', () => {
    expect(helpOf(null)).toBeNull();
    expect(helpOf(new GaugeWatch())).toBeNull();
    expect(helpOf(gauges({ sugar: 'trouble', cleanliness: 'trouble' }))).toBeNull();
  });

  it('sends the reserve for food while a store is urgent, before the waste', () => {
    expect(helpOf(gauges({ sugar: 'urgent' }))).toBe('forage');
    expect(helpOf(gauges({ protein: 'urgent' }))).toBe('forage');
    expect(helpOf(gauges({ water: 'urgent', cleanliness: 'urgent' }))).toBe('forage');
    expect(helpOf(gauges({ cleanliness: 'urgent' }))).toBe('clean');
  });

  it('has no help for a dry nest: only rain fills the soil', () => {
    expect(helpOf(gauges({ humidity: 'urgent' }))).toBeNull();
  });
});
