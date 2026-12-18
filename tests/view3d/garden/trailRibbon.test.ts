import { dashes, trailRibbon } from '@view3d/garden/trailRibbon';
import { describe, expect, it } from 'vitest';

const LINE = [0, 0, 40, 0, 40, 30];

describe('trailRibbon', () => {
  it('lies on the ground along the whole line, as wide as it was asked', () => {
    const { positions, colors, index } = trailRibbon(LINE, 3, [[0, 1]], (x) => x / 10);
    const at = (v: number) => [...positions.slice(v * 3, v * 3 + 3)];
    expect(at(0)).toEqual([0, 0, -3]);
    expect(at(4)).toEqual([0, 0, 3]);
    const last = positions.length / 3 - 1;
    expect(at(last)[2]).toBeCloseTo(30, 4);
    for (let v = 0; v <= last; v++) {
      const [x = 0, y = 0] = at(v);
      expect(y).toBeCloseTo(x / 10, 4);
      expect(Number.isFinite(x)).toBe(true);
    }
    expect(Math.max(...index)).toBe(last);
    // Clear at the edges, all there in the middle, away from the ends.
    const row = Math.floor(positions.length / 15 / 2) * 5 * 4;
    expect([colors[row + 3], colors[row + 11], colors[row + 19]]).toEqual([0, 1, 0]);
  });

  it('melts into the ground at both ends of each span', () => {
    const { colors } = trailRibbon(LINE, 3, [[0, 1]], () => 0);
    const middleAt = (row: number) => colors[row * 20 + 11];
    const rows = colors.length / 20;
    expect(middleAt(0)).toBe(0);
    expect(middleAt(rows - 1)).toBe(0);
    expect(middleAt(1)).toBeGreaterThan(0);
    expect(middleAt(1)).toBeLessThan(1);
  });

  it('is nothing without spans', () => {
    expect(trailRibbon(LINE, 3, [], () => 0).positions).toHaveLength(0);
  });
});

describe('dashes', () => {
  it('are a full line as far as it is laid, and dashes after that', () => {
    const plan = dashes(LINE, 0);
    expect(plan.length).toBeGreaterThan(4);
    expect(plan[0]?.[0]).toBe(0);
    const half = dashes(LINE, 0.5);
    expect(half[0]).toEqual([0, 0.5]);
    expect(half[1]?.[0]).toBeGreaterThan(0.5);
    expect(half.at(-1)?.[1]).toBeLessThanOrEqual(1);
    expect(dashes(LINE, 1)).toEqual([[0, 1]]);
  });
});
