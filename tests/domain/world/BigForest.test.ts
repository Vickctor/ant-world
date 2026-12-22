import { BIG_FOREST } from '@content/blueprints/bigForest';
import { BigForest } from '@domain/world/BigForest';
import { BUSH_SPECIES, SAPLING_SPECIES } from '@domain/world/forestSpecies';
import { describe, expect, it } from 'vitest';

describe('BigForest (M7-02c)', () => {
  const forest = new BigForest(BIG_FOREST);

  it('lays the same forest out every time, beyond the fine 2 m one', () => {
    expect(new BigForest(BIG_FOREST).layout).toEqual(forest.layout);
    const area = (BIG_FOREST.sizeMm ** 2 - BIG_FOREST.innerMm ** 2) / 1e6;
    expect(forest.layout.trees.length).toBe(Math.round(BIG_FOREST.perM2.trees * area));
    for (const thing of [...forest.layout.trees, ...forest.layout.logs, ...forest.layout.stones]) {
      expect(forest.isOuter(thing.x, thing.z)).toBe(true);
    }
  });

  it('keeps the ground flat at the fine forest’s edge and rolls a few cm beyond it', () => {
    expect(forest.heightAt(0, 0)).toBe(0);
    expect(forest.heightAt(forest.innerHalfMm, 300)).toBe(0);
    let low = 0;
    let high = 0;
    for (let x = -10_000; x <= 10_000; x += 250) {
      for (let z = -10_000; z <= 10_000; z += 250) {
        const h = forest.heightAt(x, z);
        low = Math.min(low, h);
        high = Math.max(high, h);
      }
    }
    expect(high - low).toBeGreaterThan(40);
    expect(high - low).toBeLessThan(120);
    // Smooth: neighbouring points 10 cm apart differ by a few mm at most.
    expect(Math.abs(forest.heightAt(5_000, 4_000) - forest.heightAt(5_100, 4_000))).toBeLessThan(5);
  });

  it('mixes four kinds of big trees, and stands where it stood before they came (M7-03a)', () => {
    const { trees, saplings, logs } = new BigForest(BIG_FOREST).layout;
    expect(new Set(trees.map((t) => t.species))).toEqual(
      new Set(['pine', 'oak', 'beech', 'birch']),
    );
    const places = [trees[0], trees.at(-1), saplings[0], logs[0]].map((t) => [
      Math.round(t?.x ?? 0),
      Math.round(t?.z ?? 0),
    ]);
    expect(places).toEqual([
      [-6994, 2258],
      [-7336, 2881],
      [6364, 4766],
      [-9328, 8202],
    ]);
  });

  it('has all nine kinds of bushes and young trees, where the old ones stood (M7-03b)', () => {
    const { saplings, bushes, stones } = new BigForest(BIG_FOREST).layout;
    expect(new Set(saplings.map((s) => s.species))).toEqual(new Set(SAPLING_SPECIES));
    expect(new Set(bushes.map((b) => b.species))).toEqual(new Set(BUSH_SPECIES));
    // The last things drawn from the seed: nothing before them moved.
    const places = [saplings.at(-1), bushes[0], bushes.at(-1), stones.at(-1)].map((t) => [
      Math.round(t?.x ?? 0),
      Math.round(t?.z ?? 0),
    ]);
    expect(places).toEqual([
      [309, -9984],
      [-7140, 7579],
      [500, 7251],
      [-2010, -4855],
    ]);
  });
});
