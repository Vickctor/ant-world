import { AwayCrew } from '@domain/labor/away/AwayCrew';
import { DeedTally } from '@domain/labor/away/DeedTally';
import { describe, expect, it } from 'vitest';
import { colonyOfAges } from '../../../support/mortalityFixtures';

describe('AwayCrew (M2-05)', () => {
  it('ranks the workers oldest first, ties by the lower id, and leaves the queen out', () => {
    const colony = colonyOfAges([3, 30, 10, 30]);
    const crew = new AwayCrew();
    crew.rank(colony);
    expect(crew.count).toBe(4);
    // Ids: queen 1, then 2 (3 days), 3 (30), 4 (10), 5 (30).
    expect([0, 1, 2, 3].map((r) => crew.at(r)?.id)).toEqual([3, 5, 4, 2]);
    expect([0, 1].map((r) => crew.fromYoungest(r)?.id)).toEqual([2, 4]);
    expect(crew.at(4)).toBeUndefined();
  });
});

describe('DeedTally (M2-05)', () => {
  it('hands the whole deeds to the group in turn and keeps the fraction for later', () => {
    const colony = colonyOfAges([5, 4, 3, 2]);
    const crew = new AwayCrew();
    crew.rank(colony);
    const tally = new DeedTally();
    const haulers = { first: 0, count: 3, fromYoungest: false };
    tally.add('loads', 4.5, haulers, crew, 0);
    tally.add('loads', 0.6, haulers, crew, 0);
    // 5 whole loads among the three oldest: 2, 2, 1; the youngest hauled nothing.
    expect([0, 1, 2, 3].map((r) => crew.at(r)?.life.loads)).toEqual([2, 2, 1, 0]);
    // The next whole one goes on in turn, to the third.
    tally.add('loads', 0.9, haulers, crew, 0);
    expect([0, 1, 2].map((r) => crew.at(r)?.life.loads)).toEqual([2, 2, 2]);
  });

  it('gives the nurses’ deeds to the youngest', () => {
    const colony = colonyOfAges([5, 4, 3, 2]);
    const crew = new AwayCrew();
    crew.rank(colony);
    new DeedTally().add('feedings', 3, { first: 0, count: 1, fromYoungest: true }, crew, 0);
    expect(crew.fromYoungest(0)?.life.feedings).toBe(3);
    expect(crew.at(0)?.life.feedings).toBe(0);
  });
});
