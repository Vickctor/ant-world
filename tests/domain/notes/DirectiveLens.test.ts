import { NOTES_BALANCE } from '@content/balance/notes';
import type { WorkKind } from '@domain/labor/WorkKind';
import { DirectiveLens, raise } from '@domain/notes/DirectiveLens';
import { describe, expect, it } from 'vitest';
import { at, HOUR, noteState, SLOT } from '../../support/noteFixtures';

function raised(table: Record<WorkKind, number>, kind: WorkKind, atLeast = 70) {
  const copy = { ...table };
  raise(copy, kind, atLeast, new Float64Array(3));
  return copy;
}

describe('raise', () => {
  it('raises a work to at least 70%, the others shrinking in proportion', () => {
    expect(raised({ forage: 40, tend: 40, clean: 20 }, 'forage')).toEqual({
      forage: 70,
      tend: 20,
      clean: 10,
    });
    expect(raised({ forage: 0, tend: 100, clean: 0 }, 'forage')).toEqual({
      forage: 70,
      tend: 30,
      clean: 0,
    });
  });

  it('rounds to whole percent that still add up to 100, the largest remainder first', () => {
    // 33 and 34 of the 67 others share 30: 14.8 and 15.2.
    expect(raised({ forage: 33, tend: 33, clean: 34 }, 'tend')).toEqual({
      forage: 15,
      tend: 70,
      clean: 15,
    });
    for (let forage = 0; forage <= 100; forage += 7) {
      for (let tend = 0; tend <= 100 - forage; tend += 11) {
        const table = raised({ forage, tend, clean: 100 - forage - tend }, 'clean');
        expect(table.forage + table.tend + table.clean).toBe(100);
        expect(table.clean).toBeGreaterThanOrEqual(70);
      }
    }
  });

  it('leaves a work that has 70% already as it is', () => {
    const table = { forage: 80, tend: 10, clean: 10 };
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
    expect(moved?.data()).toEqual({ forage: 70, tend: 20, clean: 10 });
    expect(lens.shares(state)).toBe(moved);
    expect(lens.rally(state)).toBe(true);
    // The player's own split stays.
    expect(state.shares?.data()).toEqual({ forage: 40, tend: 40, clean: 20 });
    at(state, now + HOUR);
    expect(lens.shares(state)).toBe(state.shares);
    expect(lens.rally(state)).toBe(false);
  });

  it('works the moved split out again when the player’s split changes', () => {
    const state = noteState();
    const now = state.clock.worldMs;
    state.temporary?.start('cleanMore', now, now + HOUR);
    expect(lens.shares(state)?.data()).toEqual({ forage: 15, tend: 15, clean: 70 });
    state.shares?.set({ forage: 100, tend: 0, clean: 0 });
    expect(lens.shares(state)?.data()).toEqual({ forage: 30, tend: 0, clean: 70 });
  });

  it('gives the tenders’ share to the foragers while the aphids wait, with no rally', () => {
    const state = noteState();
    const now = state.clock.worldMs;
    state.temporary?.start('aphidsWait', now, now + HOUR);
    expect(lens.shares(state)?.data()).toEqual({ forage: 80, tend: 0, clean: 20 });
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
