import { GROWTH_BALANCE } from '@content/balance/growth';
import { GrowthLevels } from '@domain/growth/GrowthLevels';
import { describe, expect, it } from 'vitest';

const B = GROWTH_BALANCE;

describe('GrowthLevels', () => {
  it('lets the queen lay fully up to the size of the next level, and stops a tenth above', () => {
    const growth = new GrowthLevels();
    expect(growth.layingFactor(40, B)).toBe(1);
    expect(growth.layingFactor(42, B)).toBeCloseTo(0.5);
    expect(growth.layingFactor(44, B)).toBeCloseTo(0);
    expect(growth.layingFactor(300, B)).toBe(0);
    growth.rise();
    expect(growth.layingFactor(80, B)).toBe(1);
  });

  it('keeps the size an older colony had, whatever levels it lacks', () => {
    const growth = new GrowthLevels({ level: 0, settled: 265 });
    expect(growth.layingFactor(265, B)).toBe(1);
    expect(growth.layingFactor(292, B)).toBe(0);
  });

  it('tells of a level before its size, and holds nothing after the last one', () => {
    const growth = new GrowthLevels();
    expect(growth.told(31, B)).toBe(false);
    expect(growth.told(32, B)).toBe(true);
    for (const _ of B.levels) growth.rise();
    expect(growth.next(B)).toBeNull();
    expect(growth.told(300, B)).toBe(false);
    expect(growth.layingFactor(300, B)).toBe(1);
  });

  it('comes back from its data', () => {
    const growth = new GrowthLevels({ level: 2, settled: 90 });
    expect(new GrowthLevels(growth.data()).data()).toEqual({ level: 2, settled: 90 });
  });
});
