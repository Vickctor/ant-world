import { localDay, planDailyCopy } from '@infrastructure/persistence/dailyCopies';
import { describe, expect, it } from 'vitest';

describe('planDailyCopy', () => {
  it("keeps a day's first save, and only the first", () => {
    expect(planDailyCopy([], '2026-12-15', 5)).toEqual({ keep: ['2026-12-15'], drop: [] });
    expect(planDailyCopy(['2026-12-15'], '2026-12-15', 5)).toBeNull();
  });

  it('drops the oldest days beyond the limit, in any stored order', () => {
    const stored = ['2026-12-12', '2026-12-14', '2026-12-10', '2026-12-13', '2026-12-11'];
    expect(planDailyCopy(stored, '2026-12-15', 5)).toEqual({
      keep: ['2026-12-15', '2026-12-14', '2026-12-13', '2026-12-12', '2026-12-11'],
      drop: ['2026-12-10'],
    });
  });

  it('keeps nothing for a day older than every kept one (a clock set far back)', () => {
    const stored = ['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15'];
    expect(planDailyCopy(stored, '2026-01-01', 5)).toBeNull();
    // An older day that still fits is kept.
    expect(planDailyCopy(['2026-12-15'], '2026-12-01', 5)).toEqual({
      keep: ['2026-12-15', '2026-12-01'],
      drop: [],
    });
  });

  it('keeps no copies with no days to keep', () => {
    expect(planDailyCopy([], '2026-12-15', 0)).toBeNull();
  });
});

describe('localDay', () => {
  it("is the machine's calendar day, as YYYY-MM-DD", () => {
    const noon = new Date(2026, 11, 5, 12, 0).getTime();
    expect(localDay(noon)).toBe('2026-12-05');
    expect(localDay(new Date(2027, 0, 1, 0, 0).getTime())).toBe('2027-01-01');
  });
});
