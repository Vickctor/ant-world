import { gardenDaylight } from '@view3d/scene/daylight';
import { frostOf, seasonKeyAt, snowCoverOf, summerKey } from '@view3d/scene/seasonLook';
import { describe, expect, it } from 'vitest';

describe('the season’s look (M4-01b)', () => {
  it('keeps midsummer’s greens, turns them rusty in autumn and grey in winter', () => {
    expect(seasonKeyAt(196, summerKey()).greenShare).toBe(0);
    const autumn = seasonKeyAt(288, summerKey());
    expect(autumn.green[0]).toBeGreaterThan(autumn.green[1]);
    expect(seasonKeyAt(15, summerKey()).grade[2]).toBeGreaterThan(1);
  });

  it('blends day by day, across the new year too', () => {
    const a = seasonKeyAt(240, summerKey()).greenShare;
    const b = seasonKeyAt(241, summerKey()).greenShare;
    expect(b).toBeGreaterThan(a);
    expect(b - a).toBeLessThan(0.05);
    const december = seasonKeyAt(364.9, summerKey());
    const january = seasonKeyAt(0.1, summerKey());
    expect(Math.abs(december.greenShare - january.greenShare)).toBeLessThan(0.01);
  });

  it('freezes the dew on a cold dawn, and keeps a faint rime in a hard frost', () => {
    expect(frostOf(1, 12)).toBe(0);
    expect(frostOf(1, -2)).toBe(1);
    expect(frostOf(0, -1)).toBe(0);
    expect(frostOf(0, -8)).toBeGreaterThan(0.2);
    expect(frostOf(0, -8)).toBeLessThan(0.5);
  });

  it('whitens the ground with the snow’s depth', () => {
    expect(snowCoverOf(0)).toBe(0);
    expect(snowCoverOf(3)).toBeGreaterThan(0);
    expect(snowCoverOf(3)).toBeLessThan(0.5);
    expect(snowCoverOf(40)).toBe(1);
  });

  it('warms the low sun in the golden hour, less in winter, not at noon', () => {
    const summer = { grade: [1, 1, 1] as const, golden: 1 };
    const winter = { grade: [1, 1, 1] as const, golden: 0.5 };
    const plain = gardenDaylight(6, 90, 'clear');
    const golden = gardenDaylight(6, 90, 'clear', summer);
    const pale = gardenDaylight(6, 90, 'clear', winter);
    const warmth = (c: readonly number[]) => (c[0] ?? 0) - (c[2] ?? 0);
    expect(warmth(golden.sunColor)).toBeGreaterThan(warmth(pale.sunColor));
    expect(warmth(pale.sunColor)).toBeGreaterThan(warmth(plain.sunColor));
    expect(gardenDaylight(50, 180, 'clear', summer).sunColor).toEqual(
      gardenDaylight(50, 180, 'clear').sunColor,
    );
  });
});
