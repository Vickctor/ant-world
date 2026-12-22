import { litterUnder, strayFrom } from '@app/scene/forest/models/litterCopies';
import { nearWood } from '@app/scene/forest/models/nearWood';
import { logCopies, type TreeFoot } from '@app/scene/forest/models/woodCopies';
import { FAR_LEVEL, woodLevel } from '@app/scene/forest/models/woodLevel';
import { FOREST } from '@content/blueprints/forest';
import { FOREST_DETAIL } from '@content/forestDetail';
import { SeededRng } from '@domain/core/SeededRng';
import { logCircles } from '@domain/world/ForestLayout';
import { GardenGround } from '@domain/world/GardenGround';
import { describe, expect, it } from 'vitest';

const ground = new GardenGround(FOREST);
const tree = (species: TreeFoot['species'], x = 0): TreeFoot => ({
  ...{ x, z: 0, radiusMm: 100, seed: 7, species },
});

describe('the forest’s wood and litter (M7-03a)', () => {
  it('draws the same things in every game, a trunk for each big tree', () => {
    const { wood, litter } = nearWood(ground);
    expect(nearWood(ground)).toEqual({ wood, litter });
    const trunks = wood.filter(({ id }) => id.startsWith('trunk_')).map(({ id }) => id);
    expect(trunks).toEqual(['trunk_pine', 'trunk_oak']);
    expect(wood.filter(({ id }) => id.startsWith('log_'))).toHaveLength(
      ground.forest?.logs.length ?? 0,
    );
    expect(litter.length).toBeGreaterThan(100);
  });

  it('keeps the stray litter and branches off the clearing', () => {
    const { wood, litter } = nearWood(ground);
    const saplings = ground.forest?.saplings.filter((s) => s.sunny) ?? [];
    const loose = [...wood.filter(({ id }) => id.startsWith('branch_')), ...litter];
    for (const { x, z } of loose) {
      const own = saplings.some(
        (s) => Math.hypot(s.x - x, s.z - z) <= FOREST_DETAIL.litter.saplingMm,
      );
      if (!own) expect(ground.inForest(x, z)).toBe(true);
    }
  });

  it('stands a stump only where the ants walk round the log anyway', () => {
    const stumps = (ground.outer?.layout.logs ?? []).flatMap((log) => {
      const stump = logCopies(log).find(({ id }) => id === 'stump_broken');
      return stump ? [{ log, stump }] : [];
    });
    expect(stumps.length).toBeGreaterThan(50);
    for (const { log, stump } of stumps) {
      // Logs may stick out over the forest's edge, where no ant walks.
      const circles = logCircles(log, 11_000);
      const near = circles.some((c) => Math.hypot(c.x - stump.x, c.z - stump.z) < 1);
      expect(near).toBe(true);
    }
  });

  it('lays each tree’s own litter under it, cones only under a pine', () => {
    const ids = (species: TreeFoot['species']) =>
      new Set(litterUnder(tree(species), new SeededRng(1)).map(({ id }) => id));
    expect(ids('pine')).toEqual(new Set(['litter_needles', 'cone_pine']));
    expect(ids('beech')).toEqual(new Set(['litter_beech']));
    const trees = [tree('oak'), tree('birch', 1_000)];
    expect(strayFrom(trees, 700, 0, new SeededRng(1))).toBe('birch');
    expect(strayFrom(trees, 200, 0, new SeededRng(1))).toBe('oak');
  });
});

describe('woodLevel', () => {
  const { nearMm, midMm } = FOREST_DETAIL.wood;

  it('gets plainer with the distance, and holds a level a little past its edge', () => {
    expect(woodLevel(nearMm - 1, FAR_LEVEL)).toBe(0);
    expect(woodLevel(nearMm + 1, FAR_LEVEL)).toBe(1);
    expect(woodLevel(nearMm + 1, 0)).toBe(0);
    expect(woodLevel(midMm + 1, 1)).toBe(1);
    expect(woodLevel(midMm * 2, 0)).toBe(FAR_LEVEL);
  });
});
