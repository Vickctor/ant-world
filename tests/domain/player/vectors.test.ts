import { carryOver, dotAt, turned } from '@domain/player/vectors';
import { describe, expect, it } from 'vitest';

describe("the player's ant's directions", () => {
  it('carries what is ahead from the ground up a wall', () => {
    const ahead = Float32Array.of(0, 0, -1);
    // The wall ahead faces her: its up is back towards her.
    carryOver(ahead, 0, Float32Array.of(0, 1, 0), 0, Float32Array.of(0, 0, 1), 0);
    expect([...ahead].map((v) => Math.round(v * 1e6) / 1e6 + 0)).toEqual([0, 1, 0]);
  });

  it('keeps it square to the new up and unit, step by step round a stalk', () => {
    const v = Float32Array.of(0, 1, 0);
    let up = Float32Array.of(1, 0, 0);
    for (let k = 1; k <= 40; k++) {
      const next = Float32Array.of(Math.cos(k / 6), 0.1, Math.sin(k / 6)).map(
        (c) => c / Math.hypot(1, 0.1),
      );
      carryOver(v, 0, up, 0, next, 0);
      up = next;
      expect(dotAt(v, 0, up, 0)).toBeCloseTo(0, 5);
      expect(Math.hypot(...v)).toBeCloseTo(1, 5);
    }
  });

  it('turns to the left about the up', () => {
    const out = new Float32Array(3);
    turned(Float32Array.of(0, 0, -1), 0, Float32Array.of(0, 1, 0), 0, Math.PI / 2, out, 0);
    expect(out[0]).toBeCloseTo(-1);
  });
});
