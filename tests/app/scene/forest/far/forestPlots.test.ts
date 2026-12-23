import { ForestPlots } from '@app/scene/forest/far/forestPlots';
import { buildUndergrowth } from '@app/scene/forest/far/undergrowth';
import { farPropGround } from '@app/scene/forest/farForestMesh';
import { BIG_FOREST } from '@content/blueprints/bigForest';
import { SeededRng } from '@domain/core/SeededRng';
import { BigForest } from '@domain/world/BigForest';
import { describe, expect, it } from 'vitest';

const forest = new BigForest(BIG_FOREST);
const plots = new ForestPlots(forest);

describe('ForestPlots (M7-02c3)', () => {
  it('puts every thing of the forest into the one region its foot is in', () => {
    let trees = 0;
    let bushes = 0;
    for (let region = 0; region < plots.side ** 2; region++) {
      const plot = plots.at(region);
      const [x0, z0] = plots.corner(region);
      for (const { x, z } of plot.bushes) {
        expect(x >= x0 && x < x0 + plots.regionMm && z >= z0 && z < z0 + plots.regionMm).toBe(true);
      }
      trees += plot.trees.length;
      bushes += plot.bushes.length;
    }
    expect(trees).toBe(forest.layout.trees.length);
    expect(bushes).toBe(forest.layout.bushes.length);
  });

  it('scatters inside the region, about as many as asked, clear of the trees', () => {
    const spots = plots.scatter(3, 200, new SeededRng(1));
    const [x0, z0] = plots.corner(3);
    expect(spots.length).toBeGreaterThan(100);
    for (const { x, z } of spots) {
      expect(x >= x0 && x <= x0 + plots.regionMm && z >= z0 && z <= z0 + plots.regionMm).toBe(true);
      for (const tree of plots.at(3).trees) {
        expect(Math.hypot(tree.x - x, tree.z - z)).toBeGreaterThanOrEqual(tree.radiusMm);
      }
    }
  });
});

describe('the undergrowth (M7-02c3)', () => {
  it('is the same every time ants come back to a region, and differs between regions', () => {
    const ground = farPropGround(forest);
    const of = (region: number) => [
      ...(buildUndergrowth({ plots, ground, layoutSeed: 7, areas: null }, region)?.getAttribute(
        'position',
      ).array ?? []),
    ];
    expect(of(3).length).toBeGreaterThan(0);
    expect(of(3)).toEqual(of(3));
    expect(of(3)).not.toEqual(of(4));
  });
});
