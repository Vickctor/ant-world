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

const OBSERVATIONS = {
  slots: [
    { id: 'feedLarva', fromDay: 0 },
    { id: null, fromDay: 20_500 },
  ],
  made: [{ id: 'scout', worldMs: 120_000 }],
  seen: 0,
  swapDay: 20_499,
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
    const progress = { stamps: STAMPS, observations: OBSERVATIONS };
    expect(parseProgress(progress)).toEqual(progress);
    const later = { stamps: { ...STAMPS, sinceWorldMs: null }, observations: OBSERVATIONS };
    expect(parseProgress(later)?.stamps.sinceWorldMs).toBeNull();
    expect(parseProgress(null)).toBeNull();
  });

  it('names the field it refuses', () => {
    const stamps = (changes: object) => ({
      stamps: { ...STAMPS, ...changes },
      observations: OBSERVATIONS,
    });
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

  it('reads the observations, and names the field it refuses (M2-07b)', () => {
    const observations = (changes: object) => ({
      stamps: STAMPS,
      observations: { ...OBSERVATIONS, ...changes },
    });
    expect(parseProgress(observations({ swapDay: null }))?.observations.swapDay).toBeNull();
    expect(refused({ stamps: STAMPS })).toBe('progress.observations');
    expect(refused(observations({ slots: [{ id: 'dance', fromDay: 0 }] }))).toBe(
      'progress.observations.slots.0.id',
    );
    expect(refused(observations({ slots: [{ id: 'scout', fromDay: 0 }] }))).toBe(
      'progress.observations',
    );
    expect(refused(observations({ seen: 2 }))).toBe('progress.observations.seen');
    expect(refused(observations({ swapDay: 1.5 }))).toBe('progress.observations.swapDay');
  });
});
