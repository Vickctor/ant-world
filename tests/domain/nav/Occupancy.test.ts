import { Occupancy } from '@domain/nav/Occupancy';
import { REGION_NEST, REGION_SURFACE } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';

describe('Occupancy', () => {
  it('counts the ants per cell and region, and is full at its capacity', () => {
    const occupancy = new Occupancy([10, 4], 2);
    expect(occupancy.free(REGION_SURFACE, 3)).toBe(true);
    occupancy.enter(REGION_SURFACE, 3);
    occupancy.enter(REGION_SURFACE, 3);
    expect(occupancy.count(REGION_SURFACE, 3)).toBe(2);
    expect(occupancy.free(REGION_SURFACE, 3)).toBe(false);
    // The other region's cell 3 is another cell.
    expect(occupancy.free(REGION_NEST, 3)).toBe(true);
    occupancy.leave(REGION_SURFACE, 3);
    expect(occupancy.free(REGION_SURFACE, 3)).toBe(true);
    occupancy.clear();
    expect(occupancy.count(REGION_SURFACE, 3)).toBe(0);
  });

  it('ignores cells outside the graph and never goes below zero', () => {
    const occupancy = new Occupancy([4], 1);
    occupancy.enter(REGION_SURFACE, -1);
    occupancy.enter(REGION_SURFACE, 4);
    occupancy.enter(REGION_NEST, 0);
    occupancy.leave(REGION_SURFACE, 1);
    expect(occupancy.count(REGION_SURFACE, 1)).toBe(0);
    expect(occupancy.count(REGION_NEST, 0)).toBe(0);
    expect(() => new Occupancy([4], 0)).toThrow(RangeError);
  });
});
