import { KnownRegions } from '@app/scene/forest/far/KnownRegions';
import { describe, expect, it } from 'vitest';

/** A strip of 500 mm regions along x, the first at 0. */
const STRIP = {
  regionMm: 500,
  corner: (region: number): readonly [number, number] => [region * 500, 0],
};

describe('KnownRegions', () => {
  it('gives the nearest known regions, the nearest first, at most so many', () => {
    const known = new KnownRegions(STRIP, 2);
    for (const region of [0, 3, 7, 8]) known.add(region);
    expect(known.nearest(250, 250)).toEqual([0, 3]);
    expect(known.nearest(4_200, 250)).toEqual([8, 7]);
  });

  it('works them out anew only for a new region or a moved camera', () => {
    const known = new KnownRegions(STRIP, 4);
    known.add(1);
    expect(known.nearest(0, 0)).toEqual([1]);
    expect(known.nearest(100, 0)).toBeNull();
    expect(known.nearest(300, 0)).toEqual([1]);
    known.add(0);
    expect(known.nearest(300, 0)).toEqual([0, 1]);
  });
});
