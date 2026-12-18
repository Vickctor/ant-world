import { footprints } from '@view3d/garden/footprints';
import { describe, expect, it } from 'vitest';

const LINE = [0, 0, 40, 0];
/** A centre and six rim points for each print. */
const PER_PRINT = 7;

describe('footprints', () => {
  it('step left and right of the line in turn, on the ground', () => {
    const { positions, colors } = footprints(LINE, [[0, 1]], (x) => x / 10);
    const prints = positions.length / 3 / PER_PRINT;
    expect(prints).toBeGreaterThan(20);
    const sides = new Set<number>();
    for (let p = 0; p < prints; p++) {
      const [x = 0, y = 0, z = 0] = positions.slice(p * PER_PRINT * 3, p * PER_PRINT * 3 + 3);
      expect(y).toBeCloseTo(x / 10, 4);
      sides.add(Math.sign(z));
      // Clear at the rim.
      expect(colors[(p * PER_PRINT + 1) * 4 + 3]).toBe(0);
    }
    expect(sides).toEqual(new Set([-1, 1]));
  });

  it('fade out at the ends and are worn unevenly in between', () => {
    const { colors } = footprints(LINE, [[0, 1]], () => 0);
    const prints = colors.length / 4 / PER_PRINT;
    const shown = (p: number) => colors[p * PER_PRINT * 4 + 3] ?? 0;
    expect(shown(0)).toBe(0);
    const middle = Array.from({ length: 6 }, (_, k) => shown(Math.floor(prints / 2) + k));
    expect(Math.min(...middle)).toBeGreaterThan(0);
    expect(new Set(middle).size).toBeGreaterThan(1);
  });

  it('keep the same prints in place as more of the trail is laid', () => {
    const short = footprints(LINE, [[0, 0.5]], () => 0).positions;
    const long = footprints(LINE, [[0, 1]], () => 0).positions;
    expect([...long.slice(0, 3 * PER_PRINT * 3)]).toEqual([...short.slice(0, 3 * PER_PRINT * 3)]);
  });

  it('is nothing without spans', () => {
    expect(footprints(LINE, [], () => 0).positions).toHaveLength(0);
  });
});
