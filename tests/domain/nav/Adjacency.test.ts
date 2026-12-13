import { Adjacency } from '@domain/nav/Adjacency';
import { describe, expect, it } from 'vitest';

describe('Adjacency', () => {
  it('reads a cell’s neighbours from its mask, in direction order', () => {
    // A 4-wide row-major grid: right, left, down, up.
    const adjacency = new Adjacency(16, [1, -1, 4, -4], [10, 10, 12, 12]);
    adjacency.masks[5] = 0b1101;
    const cells = new Int32Array(4);
    const costs = new Uint8Array(4);
    expect(adjacency.read(5, cells, costs)).toBe(3);
    expect(Array.from(cells.subarray(0, 3))).toEqual([6, 9, 1]);
    expect(Array.from(costs.subarray(0, 3))).toEqual([10, 12, 12]);
    expect(adjacency.read(0, cells, costs)).toBe(0);
  });

  it('handles the 32nd direction (the sign bit)', () => {
    const deltas = Array.from({ length: 32 }, (_, k) => k + 1);
    const adjacency = new Adjacency(64, deltas, new Array<number>(32).fill(10));
    adjacency.masks[0] = 1 << 31;
    const cells = new Int32Array(32);
    expect(adjacency.read(0, cells, new Uint8Array(32))).toBe(1);
    expect(cells[0]).toBe(32);
  });

  it('refuses mismatched or too many directions', () => {
    expect(() => new Adjacency(4, [1, -1], [10])).toThrow(RangeError);
    const many = new Array<number>(33).fill(1);
    expect(() => new Adjacency(4, many, many)).toThrow(RangeError);
  });
});
