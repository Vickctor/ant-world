import { parseProgress } from '@domain/progress/parseSavedProgress';
import { SaveFormatError } from '@domain/sim/saveFields';
import { describe, expect, it } from 'vitest';

const STAMPS = {
  sinceWorldMs: 1_000,
  earned: [{ id: 'firstEgg', worldMs: 60_000 }],
  seen: 1,
  tasted: ['apple'],
  raining: false,
};

/** The field the parser refused, or null. */
function refused(raw: unknown): string | null {
  try {
    parseProgress(raw);
    return null;
  } catch (error) {
    if (error instanceof SaveFormatError) return error.path;
    throw error;
  }
}

describe('parseProgress', () => {
  it('reads the stamps, and none without a colony', () => {
    expect(parseProgress({ stamps: STAMPS })).toEqual({ stamps: STAMPS });
    expect(parseProgress({ stamps: { ...STAMPS, sinceWorldMs: null } })?.stamps.sinceWorldMs).toBe(
      null,
    );
    expect(parseProgress(null)).toBeNull();
  });

  it('names the field it refuses', () => {
    const stamps = (changes: object) => ({ stamps: { ...STAMPS, ...changes } });
    expect(refused({})).toBe('progress.stamps');
    expect(refused(stamps({ earned: [{ id: 'gold', worldMs: 0 }] }))).toBe(
      'progress.stamps.earned.0.id',
    );
    expect(
      refused(
        stamps({
          earned: [
            { id: 'day', worldMs: 0 },
            { id: 'day', worldMs: 1 },
          ],
        }),
      ),
    ).toBe('progress.stamps.earned');
    expect(refused(stamps({ seen: 2 }))).toBe('progress.stamps.seen');
    expect(refused(stamps({ tasted: ['cake'] }))).toBe('progress.stamps.tasted.0');
    expect(refused(stamps({ raining: 'yes' }))).toBe('progress.stamps.raining');
  });
});
