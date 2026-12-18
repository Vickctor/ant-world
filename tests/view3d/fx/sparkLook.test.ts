import { SPARK_KINDS, SPARK_LOOKS, type SparkState, sparkAt } from '@view3d/fx/sparkLook';
import { describe, expect, it } from 'vitest';

describe('sparkAt (M5-02)', () => {
  it('fades in quickly, out slowly, and is gone at the end of its life', () => {
    const out: SparkState = { radiusMm: 0, opacity: 0, riseMm: 0 };
    for (const kind of SPARK_KINDS) {
      const look = SPARK_LOOKS[kind];
      expect(sparkAt(look, 0, out).opacity).toBe(0);
      expect(sparkAt(look, 1 / 6, out).opacity).toBeCloseTo(look.opacity);
      expect(sparkAt(look, 0.6, out).opacity).toBeLessThan(look.opacity);
      expect(sparkAt(look, 1, out).opacity).toBeCloseTo(0);
    }
  });

  it('grows or shrinks evenly and rises eased, writing into the same object', () => {
    const out: SparkState = { radiusMm: 0, opacity: 0, riseMm: 0 };
    const glint = SPARK_LOOKS.glint;
    expect(sparkAt(glint, 0.5, out)).toBe(out);
    expect(out.radiusMm).toBeCloseTo((glint.fromMm + glint.toMm) / 2);
    expect(out.riseMm).toBeCloseTo(glint.riseMm * 0.75);
    expect(sparkAt(SPARK_LOOKS.drop, 1, out).riseMm).toBeCloseTo(SPARK_LOOKS.drop.riseMm);
  });

  it('stays subtle: every light is small and none fully opaque', () => {
    for (const kind of SPARK_KINDS) {
      expect(SPARK_LOOKS[kind].toMm).toBeLessThanOrEqual(4);
      expect(SPARK_LOOKS[kind].opacity).toBeLessThan(1);
      expect(SPARK_LOOKS[kind].lifeS).toBeLessThanOrEqual(2);
    }
  });
});
