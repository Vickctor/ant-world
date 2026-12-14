import { thermalRate } from '@domain/climate/ThermalResponse';
import { describe, expect, it } from 'vitest';

const CURVE = { minC: 10, referenceC: 24, optimumC: 30, maxC: 36 };

describe('thermalRate', () => {
  it('is 1 at the reference, nothing outside the range', () => {
    expect(thermalRate(24, CURVE)).toBe(1);
    expect(thermalRate(10, CURVE)).toBe(0);
    expect(thermalRate(5, CURVE)).toBe(0);
    expect(thermalRate(36, CURVE)).toBe(0);
    expect(thermalRate(40, CURVE)).toBe(0);
    expect(thermalRate(Number.NaN, CURVE)).toBe(0);
  });

  it('rises evenly to the optimum and falls evenly beyond it', () => {
    expect(thermalRate(17, CURVE)).toBeCloseTo(0.5);
    expect(thermalRate(30, CURVE)).toBeCloseTo(20 / 14);
    expect(thermalRate(33, CURVE)).toBeCloseTo(10 / 14);
    expect(thermalRate(29.9, CURVE)).toBeLessThan(thermalRate(30, CURVE));
    expect(thermalRate(30.1, CURVE)).toBeLessThan(thermalRate(30, CURVE));
  });
});
