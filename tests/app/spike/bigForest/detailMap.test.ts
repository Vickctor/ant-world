import {
  DETAIL_NOW,
  DETAIL_PAST,
  DETAIL_UNSEEN,
  DetailMap,
  REGION_SIZES_MM,
} from '@app/spike/bigForest/detailMap';
import { describe, expect, it } from 'vitest';

describe('DetailMap (M7-02b)', () => {
  it.each(REGION_SIZES_MM)(
    'marks the middle now, the explored circle past, far unseen: %i mm',
    (region) => {
      const map = new DetailMap(10_000, 1_000, region);
      expect(map.side * region).toBeGreaterThanOrEqual(20_000);
      expect(map.at(0, 0)).toBe(DETAIL_NOW);
      expect(map.at(2_000, 1_000)).toBe(DETAIL_PAST);
      expect(map.at(9_500, -9_500)).toBe(DETAIL_UNSEEN);
      expect(map.count(DETAIL_PAST)).toBeGreaterThan(0);
      expect(map.count(DETAIL_UNSEEN) + map.count(DETAIL_PAST) + map.count(DETAIL_NOW)).toBe(
        map.side ** 2,
      );
    },
  );

  it('reaches out along the scouts’ paths beyond the circle', () => {
    const map = new DetailMap(10_000, 1_000, 250);
    let far = 0;
    for (let j = 0; j < map.side; j++) {
      for (let i = 0; i < map.side; i++) {
        const x = -10_000 + (i + 0.5) * 250;
        const z = -10_000 + (j + 0.5) * 250;
        if (Math.hypot(x, z) > 4_000 && map.at(x, z) === DETAIL_PAST) far++;
      }
    }
    expect(far).toBeGreaterThan(20);
  });
});
