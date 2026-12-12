import { SeededRng } from '@domain/core/SeededRng';
import { describe, expect, it } from 'vitest';

function draws(rng: SeededRng, count: number): number[] {
  return Array.from({ length: count }, () => rng.nextUint32());
}

describe('SeededRng', () => {
  it('implements xoshiro128** exactly (reference outputs for state 1, 2, 3, 4)', () => {
    const rng = new SeededRng(0);
    rng.restore({ seed: 0, words: [1, 2, 3, 4] });
    expect(draws(rng, 4)).toEqual([11520, 0, 5927040, 70819200]);
  });

  it('repeats the same sequence for the same seed', () => {
    expect(draws(new SeededRng(42), 100)).toEqual(draws(new SeededRng(42), 100));
  });

  it('gives different sequences for different seeds', () => {
    expect(draws(new SeededRng(1), 10)).not.toEqual(draws(new SeededRng(2), 10));
  });

  it('keeps the seeding stable across versions (saves depend on it)', () => {
    expect(draws(new SeededRng(12345), 3)).toMatchInlineSnapshot(`
      [
        518667457,
        440444462,
        4232892992,
      ]
    `);
  });

  it('rejects non-integer seeds', () => {
    expect(() => new SeededRng(1.5)).toThrow(RangeError);
    expect(() => new SeededRng(Number.NaN)).toThrow(RangeError);
  });

  describe('fork', () => {
    it('depends only on the seed and the label, not on earlier draws', () => {
      const fresh = new SeededRng(7);
      const used = new SeededRng(7);
      draws(used, 50);
      expect(draws(fresh.fork('npc') as SeededRng, 5)).toEqual(
        draws(used.fork('npc') as SeededRng, 5),
      );
    });

    it('gives independent streams for different labels and for the parent', () => {
      const root = new SeededRng(7);
      const npc = draws(root.fork('npc') as SeededRng, 5);
      const mortality = draws(root.fork('mortality') as SeededRng, 5);
      expect(npc).not.toEqual(mortality);
      expect(npc).not.toEqual(draws(new SeededRng(7), 5));
    });
  });

  describe('state and restore', () => {
    it('continues exactly where the saved state left off', () => {
      const rng = new SeededRng(99);
      draws(rng, 10);
      const saved = rng.state();
      const expected = draws(rng, 10);

      const restored = new SeededRng(0);
      restored.restore(saved);
      expect(draws(restored, 10)).toEqual(expected);
      expect(restored.state().seed).toBe(99);
    });

    it('survives a JSON round trip', () => {
      const rng = new SeededRng(5);
      const restored = new SeededRng(0);
      restored.restore(JSON.parse(JSON.stringify(rng.state())));
      expect(draws(restored, 5)).toEqual(draws(rng, 5));
    });

    it('rejects corrupt states', () => {
      const rng = new SeededRng(1);
      expect(() => rng.restore({ seed: 1, words: [0, 0, 0, 0] })).toThrow(RangeError);
      expect(() => rng.restore({ seed: -1, words: [1, 2, 3, 4] })).toThrow(RangeError);
      expect(() => rng.restore({ seed: 1, words: [1, 2, 3, 2 ** 32] })).toThrow(RangeError);
      expect(() =>
        rng.restore({ seed: 1, words: [1, 2, 3] } as unknown as Parameters<typeof rng.restore>[0]),
      ).toThrow(RangeError);
    });
  });

  describe('float, int, chance', () => {
    const rng = new SeededRng(2026);

    it('returns floats in [0, 1)', () => {
      for (let i = 0; i < 10_000; i++) {
        const value = rng.float();
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThan(1);
      }
    });

    it('returns roughly uniform integers in range', () => {
      const buckets = new Array<number>(10).fill(0);
      const samples = 100_000;
      for (let i = 0; i < samples; i++) {
        const value = rng.int(10);
        expect(Number.isInteger(value) && value >= 0 && value < 10).toBe(true);
        buckets[value] = (buckets[value] ?? 0) + 1;
      }
      for (const count of buckets) {
        expect(Math.abs(count - samples / 10)).toBeLessThan(samples / 100);
      }
      expect(rng.int(1)).toBe(0);
    });

    it('rejects invalid ranges', () => {
      expect(() => rng.int(0)).toThrow(RangeError);
      expect(() => rng.int(2.5)).toThrow(RangeError);
      expect(() => rng.int(2 ** 32 + 1)).toThrow(RangeError);
    });

    it('treats probabilities 0 and 1 as never and always', () => {
      for (let i = 0; i < 1_000; i++) {
        expect(rng.chance(0)).toBe(false);
        expect(rng.chance(1)).toBe(true);
      }
    });
  });
});
