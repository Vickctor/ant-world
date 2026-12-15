import { parseShift } from '@domain/notes/parseSavedShift';
import { SaveFormatError } from '@domain/sim/saveFields';
import { describe, expect, it } from 'vitest';

describe('parseShift', () => {
  it('reads a running shift, or none', () => {
    expect(parseShift(null)).toBeNull();
    const shift = { option: 'cleanMore', sinceMs: 100, untilMs: 200 };
    expect(parseShift(shift)).toEqual(shift);
  });

  it('turns down a shift it cannot trust, naming the field', () => {
    const bad: [unknown, string][] = [
      [{ option: 'bribe', sinceMs: 0, untilMs: 1 }, 'directives.shift.option'],
      [{ option: 'cleanMore', sinceMs: 'now', untilMs: 1 }, 'directives.shift.sinceMs'],
      [
        { option: 'cleanMore', sinceMs: 0, untilMs: Number.POSITIVE_INFINITY },
        'directives.shift.untilMs',
      ],
      [{ option: 'cleanMore', sinceMs: 5, untilMs: 5 }, 'directives.shift.untilMs'],
      ['soon', 'directives.shift'],
    ];
    for (const [raw, field] of bad) {
      expect(() => parseShift(raw)).toThrow(SaveFormatError);
      try {
        parseShift(raw);
      } catch (error) {
        expect((error as SaveFormatError).path).toBe(field);
      }
    }
  });
});
