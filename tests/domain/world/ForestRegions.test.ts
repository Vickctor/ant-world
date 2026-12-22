import { DETAIL_NOW, DETAIL_PAST, DETAIL_UNSEEN, ForestRegions } from '@domain/world/ForestRegions';
import { describe, expect, it } from 'vitest';

const SHAPE = { sizeMm: 20_000, innerMm: 2_000, regionMm: 500 };

describe('ForestRegions (M7-02c2)', () => {
  it('knows the fine forest and nothing beyond it at first', () => {
    const regions = new ForestRegions(SHAPE);
    expect(regions.side).toBe(40);
    expect(regions.explored(regions.regionAt(0, 0))).toBe(true);
    expect(regions.explored(regions.regionAt(3_000, 0))).toBe(false);
    expect(regions.count).toBe(0);
    expect(regions.pack()).toBe('');
  });

  it('explores the region an ant walks in, once', () => {
    const regions = new ForestRegions(SHAPE);
    regions.walk(3_100, -2_200, 0);
    regions.walk(3_200, -2_100, 0);
    regions.walk(200, 100, 0);
    expect(regions.count).toBe(1);
    expect(regions.explored(regions.regionAt(3_400, -2_400))).toBe(true);
    expect(regions.regionAt(10_500, 0)).toBe(-1);
  });

  it('packs into a short hex string and back', () => {
    const regions = new ForestRegions(SHAPE);
    regions.walk(3_100, -2_200, 0);
    regions.walk(-8_000, 9_000, 0);
    const packed = regions.pack();
    expect(packed).toMatch(/^[0-9a-f]{400}$/);
    const back = new ForestRegions(SHAPE, packed);
    expect(back.count).toBe(2);
    expect(back.pack()).toBe(packed);
    expect(back.explored(back.regionAt(-8_000, 9_000))).toBe(true);
  });

  it('explores a save of another size anew', () => {
    expect(new ForestRegions(SHAPE, 'ff').count).toBe(0);
  });

  it('is seen now for a while after the last ant, then a while ago; the fine forest always now', () => {
    const regions = new ForestRegions(SHAPE);
    const edge = regions.regionAt(SHAPE.sizeMm / 2 - 1, SHAPE.sizeMm / 2 - 1);
    expect(regions.detail(edge, 0, 100)).toBe(DETAIL_UNSEEN);
    regions.walk(SHAPE.sizeMm / 2 - 1, SHAPE.sizeMm / 2 - 1, 1_000);
    expect(regions.detail(edge, 1_100, 100)).toBe(DETAIL_NOW);
    expect(regions.detail(edge, 1_101, 100)).toBe(DETAIL_PAST);
    expect(regions.detail(regions.regionAt(0, 0), 1_000_000, 100)).toBe(DETAIL_NOW);
    // After a load only that it was explored is known.
    const back = new ForestRegions(SHAPE, regions.pack());
    expect(back.detail(edge, 1_000, 100)).toBe(DETAIL_PAST);
  });
});
