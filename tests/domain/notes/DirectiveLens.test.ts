import { NOTES_BALANCE } from '@content/balance/notes';
import type { ShareKind, WorkKind } from '@domain/labor/WorkKind';
import { DirectiveLens, raise } from '@domain/notes/DirectiveLens';
import { describe, expect, it } from 'vitest';
import { at, HOUR, noteState, SLOT } from '../../support/noteFixtures';

type Table = Record<ShareKind, number>;

/** A split with the outside works given, and no scouting, nursing or reserve unless asked. */
const split = (forage: number, tend: number, clean: number, rest: Partial<Table> = {}): Table => ({
  forage,
  tend,
  clean,
  dig: 0,
  scout: 0,
  nurse: 0,
  guard: 0,
  reserve: 0,
  ...rest,
});

function raised(table: Table, kind: WorkKind, atLeast = 70) {
  const copy = { ...table };
  raise(copy, kind, atLeast, new Float64Array(6));
  return copy;
}

describe('raise', () => {
  it('raises a work to at least 70% of the outside shares, the others shrinking in proportion', () => {
    expect(raised(split(40, 40, 20), 'forage')).toEqual(split(70, 20, 10));
    expect(raised(split(0, 100, 0), 'forage')).toEqual(split(70, 30, 0));
  });

  it('keeps nursing and the reserve as they are (M2-07f)', () => {
    // The outside shares are 12 + 12 + 6 + 5 = 35: 70% of them is 24.5, so 25.
    const table = split(12, 12, 6, { scout: 5, nurse: 35, guard: 0, reserve: 30 });
    expect(raised(table, 'forage')).toEqual(
      split(25, 5, 3, { scout: 2, nurse: 35, guard: 0, reserve: 30 }),
    );
  });

  it('rounds to whole percent that still add up, the largest remainder first', () => {
    // 33 and 34 of the 67 others share 30: 14.8 and 15.2.
    expect(raised(split(33, 33, 34), 'tend')).toEqual(split(15, 70, 15));
    for (let forage = 0; forage <= 100; forage += 7) {
      for (let tend = 0; tend <= 100 - forage; tend += 11) {
        const table = raised(split(forage, tend, 100 - forage - tend), 'clean');
        expect(table.forage + table.tend + table.clean).toBe(100);
        expect(table.clean).toBeGreaterThanOrEqual(70);
      }
    }
  });

  it('leaves a work that has 70% already as it is', () => {
    const table = split(80, 10, 10);
    expect(raised(table, 'forage')).toEqual(table);
  });
});

describe('DirectiveLens', () => {
  const lens = new DirectiveLens(NOTES_BALANCE.shift);

  it('is the player’s split while no shift runs', () => {
    const state = noteState();
    expect(lens.shares(state)).toBe(state.shares);
    expect(lens.rally(state)).toBe(false);
    expect(lens.stayIn(state)).toBe(false);
  });

  it('moves the split while a shift runs, and is the player’s again at its end', () => {
    const state = noteState();
    const now = state.clock.worldMs;
    state.temporary?.start('seekProtein', now, now + HOUR);
    const moved = lens.shares(state);
    // The player's 12 / 12 / 6 and 5 scouting: gathering to 70% of the 35 outside, 25.
    expect(moved?.ratio()).toEqual(split(25, 5, 3, { scout: 2, nurse: 35, guard: 0, reserve: 30 }));
    expect(lens.shares(state)).toBe(moved);
    expect(lens.rally(state)).toBe(true);
    // The player's own split stays.
    expect(state.shares?.ratio()).toEqual(
      split(12, 12, 6, { scout: 5, nurse: 35, guard: 0, reserve: 30 }),
    );
    at(state, now + HOUR);
    expect(lens.shares(state)).toBe(state.shares);
    expect(lens.rally(state)).toBe(false);
  });

  it('works the moved split out again when the player’s split changes', () => {
    const state = noteState();
    const now = state.clock.worldMs;
    state.temporary?.start('cleanMore', now, now + HOUR);
    expect(lens.shares(state)?.ratio()).toEqual(
      split(4, 4, 25, { scout: 2, nurse: 35, guard: 0, reserve: 30 }),
    );
    state.shares?.set(split(30, 0, 0, { scout: 5, nurse: 35, guard: 0, reserve: 30 }));
    expect(lens.shares(state)?.ratio()).toEqual(
      split(9, 0, 25, { scout: 1, nurse: 35, guard: 0, reserve: 30 }),
    );
  });

  it('moves whole workers once they are counted (MS-01b)', () => {
    const state = noteState();
    const now = state.clock.worldMs;
    state.shares?.fit(12);
    state.temporary?.start('aphidsWait', now, now + HOUR);
    const own = state.shares?.crewOf(12);
    if (!own) throw new Error('a split expected');
    expect(lens.shares(state)?.crewOf(12)).toEqual({
      ...own,
      forage: own.forage + own.tend,
      tend: 0,
    });
  });

  it('gives the tenders’ share to the foragers while the aphids wait, with no rally', () => {
    const state = noteState();
    const now = state.clock.worldMs;
    state.temporary?.start('aphidsWait', now, now + HOUR);
    expect(lens.shares(state)?.ratio()).toEqual(
      split(24, 0, 6, { scout: 5, nurse: 35, guard: 0, reserve: 30 }),
    );
    expect(lens.rally(state)).toBe(false);
  });

  it('keeps everyone in before the rain when asked to, the split as it is', () => {
    const state = noteState();
    state.temporary?.start('homeBeforeRain', state.clock.worldMs, (SLOT + 1) * HOUR);
    expect(lens.stayIn(state)).toBe(true);
    expect(lens.rally(state)).toBe(false);
    expect(lens.shares(state)).toBe(state.shares);
  });
});
