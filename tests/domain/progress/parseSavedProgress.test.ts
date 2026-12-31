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

const SIGHTINGS = {
  made: [
    { id: 'robin', worldMs: 60_000 },
    { id: 'webCatch', worldMs: 120_000 },
  ],
  seen: 1,
};

const MISSIONS = {
  slots: [
    { id: 'killTwo', count: 1, since: null, fromMs: 0 },
    { id: null, count: 0, since: null, fromMs: 90_000 },
    { id: 'guardAphids', count: 3, since: 5_000, fromMs: 0 },
  ],
  recent: [{ id: 'haulLoads', worldMs: 60_000 }],
  done: 4,
  seen: 3,
  swappedAt: 2_000,
  points: 2,
  chain: ['aphids'],
  chainSeen: 0,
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
    const progress = {
      stamps: STAMPS,
      observations: OBSERVATIONS,
      sightings: SIGHTINGS,
      missions: MISSIONS,
      year: null,
    };
    expect(parseProgress(progress)).toEqual(progress);
    const later = {
      stamps: { ...STAMPS, sinceWorldMs: null },
      observations: OBSERVATIONS,
      sightings: SIGHTINGS,
      missions: MISSIONS,
      year: null,
    };
    expect(parseProgress(later)?.stamps.sinceWorldMs).toBeNull();
    expect(parseProgress(null)).toBeNull();
  });

  it('names the field it refuses', () => {
    const stamps = (changes: object) => ({
      stamps: { ...STAMPS, ...changes },
      observations: OBSERVATIONS,
      sightings: SIGHTINGS,
      missions: MISSIONS,
      year: null,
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
      sightings: SIGHTINGS,
      missions: MISSIONS,
      year: null,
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

  it('reads the missions, and names the field it refuses (MS-22a)', () => {
    const missions = (changes: object) => ({
      stamps: STAMPS,
      observations: OBSERVATIONS,
      sightings: SIGHTINGS,
      missions: { ...MISSIONS, ...changes },
      year: null,
    });
    expect(parseProgress(missions({ swappedAt: null }))?.missions.swappedAt).toBeNull();
    expect(refused(missions({ seen: 5 }))).toBe('progress.missions.seen');
    expect(refused(missions({ points: -1 }))).toBe('progress.missions.points');
    expect(refused(missions({ recent: [{ id: 'nap', worldMs: 0 }] }))).toBe(
      'progress.missions.recent.0.id',
    );
    const slot = { id: null, count: 0, since: null, fromMs: 0 };
    expect(refused(missions({ slots: [slot, slot, slot, slot] }))).toBe('progress.missions.slots');
  });

  it('reads the animals watched, and names the field it refuses (MV-06)', () => {
    const watched = (changes: object) => ({
      ...{ stamps: STAMPS, observations: OBSERVATIONS, missions: MISSIONS, year: null },
      sightings: { ...SIGHTINGS, ...changes },
    });
    expect(parseProgress(watched({}))?.sightings).toEqual(SIGHTINGS);
    expect(refused({ stamps: STAMPS, observations: OBSERVATIONS })).toBe('progress.sightings');
    expect(refused(watched({ made: [{ id: 'yeti', worldMs: 0 }], seen: 0 }))).toBe(
      'progress.sightings.made.0.id',
    );
    const [robin] = SIGHTINGS.made;
    expect(refused(watched({ made: [robin, robin] }))).toBe('progress.sightings.made');
    expect(refused(watched({ seen: 3 }))).toBe('progress.sightings.seen');
  });
});
