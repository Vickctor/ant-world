import { filmed, pixelRatioFor, RENDER_QUALITY } from '@view3d/gfx/QualityTier';
import { describe, expect, it } from 'vitest';

describe('pixelRatioFor (ADR-0150)', () => {
  const drawn = (tier: 'low' | 'light' | 'medium' | 'high', dpr: number, w: number, h: number) =>
    pixelRatioFor(RENDER_QUALITY[tier], dpr, w, h) ** 2 * w * h;

  it('keeps the low tier within its pixels on a big window, and whole on a small one', () => {
    expect(drawn('low', 1, 1_920, 1_080)).toBeCloseTo(1_200_000, 0);
    expect(pixelRatioFor(RENDER_QUALITY.low, 1.25, 1_366, 768)).toBe(1);
  });

  it('draws as few pixels on the light tier, without effects but with a shadow (ADR-0154)', () => {
    expect(drawn('light', 1, 1_920, 1_080)).toBeCloseTo(1_200_000, 0);
    expect(filmed(RENDER_QUALITY.light)).toBe(false);
    expect(RENDER_QUALITY.light.shadowMapSize).toBeGreaterThan(0);
  });

  it('leaves the medium tier as it was up to 2560 × 1440, and the high one always', () => {
    expect(pixelRatioFor(RENDER_QUALITY.medium, 1, 2_560, 1_440)).toBe(1);
    expect(drawn('medium', 1, 3_840, 2_160)).toBeCloseTo(3_700_000, 0);
    expect(pixelRatioFor(RENDER_QUALITY.high, 2, 3_840, 2_160)).toBe(2);
  });
});
