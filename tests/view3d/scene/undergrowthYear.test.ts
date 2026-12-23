import {
  isUp,
  sproutNumber,
  summerUndergrowth,
  undergrowthOn,
} from '@view3d/scene/undergrowthYear';
import { describe, expect, it } from 'vitest';

const on = (day: number) => undergrowthOn(day, summerUndergrowth());

describe('undergrowthOn (M7-04)', () => {
  it('has flowers and ferns in summer, none in winter', () => {
    expect(on(196)).toMatchObject({ flower: 1, fern: 1, withered: 0 });
    for (const day of [350, 10, 50]) {
      expect(on(day)).toMatchObject({ flower: 0, fern: 0, mushroom: 0 });
    }
  });

  it('brings the mushrooms in autumn, when the ferns go brown before they go', () => {
    expect(on(280).mushroom).toBeGreaterThan(3 * on(196).mushroom);
    expect(on(310).withered).toBeGreaterThan(0.9);
    expect(on(310).fern).toBe(1);
  });

  it('lets each plant come and go in its own time, and the moss stay', () => {
    const spring = on(100);
    const up = Array.from({ length: 500 }, (_, k) =>
      isUp('flower', sproutNumber(k * 7919), spring),
    );
    const share = up.filter(Boolean).length / up.length;
    expect(share).toBeGreaterThan(spring.flower - 0.1);
    expect(share).toBeLessThan(spring.flower + 0.1);
    expect(isUp('always', 1, on(10))).toBe(true);
  });
});
