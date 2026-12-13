import { formatRoughDuration } from '@ui/i18n/format';
import { describe, expect, it } from 'vitest';

describe('formatRoughDuration', () => {
  it('names the two largest units', () => {
    expect(formatRoughDuration(2 * 24 * 60)).toBe('2 nap');
    expect(formatRoughDuration(2 * 24 * 60 - 1)).toBe('2 nap'); // to the hour from a day on
    expect(formatRoughDuration(24 * 60 - 20)).toBe('1 nap');
    expect(formatRoughDuration(23 * 60 + 20)).toBe('23 óra 20 perc');
    expect(formatRoughDuration(44 * 60 + 12)).toBe('1 nap 20 óra');
    expect(formatRoughDuration(3 * 60 + 5)).toBe('3 óra 5 perc');
    expect(formatRoughDuration(120)).toBe('2 óra');
    expect(formatRoughDuration(12.4)).toBe('12 perc');
    expect(formatRoughDuration(-3)).toBe('0 perc');
  });
});
