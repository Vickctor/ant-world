import { YEAR_GOALS } from '@content/balance/yearGoals';
import { LASIUS_NIGER } from '@content/species/lasiusNiger';
import { SpeciesProfile } from '@domain/species/SpeciesProfile';
import type { Season } from '@domain/time/Season';
import { parseYear } from '@domain/year/parseSavedYear';
import { YearBook } from '@domain/year/YearBook';
import { YearSystem } from '@domain/year/YearSystem';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';

/** A book and a colony of `workers` over a clock whose season the test sets. */
function setup(workers: number) {
  const book = new YearBook(null, 3);
  const now = { season: 'spring' as Season, worldMs: 0 };
  const state = {
    year: book,
    season: { seasonAt: () => now.season },
    colony: testColony(1, 1, workers),
    clock: now,
    config: { difficulty: 'normal' },
    chronicle: { log: { entries: [] } },
  };
  const system = new YearSystem(new SpeciesProfile(LASIUS_NIGER));
  const look = (season: Season) => {
    now.season = season;
    now.worldMs += 1;
    system.update({ state } as never);
  };
  return { book, look };
}

describe('the colony’s year (M10-10)', () => {
  it('records each season with its goals, and counts the years by the springs', () => {
    const { book, look } = setup(YEAR_GOALS.springWorkers.normal);
    look('spring');
    look('spring');
    look('summer');
    expect(book.records).toEqual([
      expect.objectContaining({
        year: 1,
        season: 'spring',
        goals: [{ id: 'springWorkers', met: true }],
      }),
    ]);
    look('autumn');
    look('winter');
    look('spring');
    expect(book.data?.year).toBe(2);
    expect(book.records).toHaveLength(3);
    expect(book.records[0]?.goals).toEqual([{ id: 'summerWorkers', met: false }]);
  });

  it('judges the queen when the winter ends, and marks the card read once', () => {
    const { book, look } = setup(5);
    look('winter');
    look('spring');
    expect(book.records[0]?.goals).toEqual([{ id: 'winterSurvive', met: true }]);
    expect(book.unseen).toBe(1);
    expect(book.see()).toBe(true);
    expect(book.see()).toBe(false);
  });

  it('reads back what it saves', () => {
    const { book, look } = setup(40);
    look('spring');
    look('summer');
    expect(parseYear(JSON.parse(JSON.stringify(book.data)))).toEqual(book.data);
    expect(parseYear(null)).toBeNull();
  });
});
