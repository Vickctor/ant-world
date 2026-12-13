import { gardenDecor } from '@app/scene/gardenDecor';
import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import { GardenGround } from '@domain/world/GardenGround';
import { ASSET_KINDS } from '@view3d/assets/assetIds.gen';
import { describe, expect, it } from 'vitest';

describe('gardenDecor', () => {
  const ground = new GardenGround(GARDEN_PATCH);
  const decor = gardenDecor(ground);

  it('places every stone, leaf and plant of the blueprint with a model of its kind', () => {
    const { stones, leaves, plants } = GARDEN_PATCH;
    expect(decor).toHaveLength(stones.length + leaves.length + plants.length);
    for (const item of decor) {
      expect(ASSET_KINDS[item.id]).toBe('prop');
    }
    expect(decor.filter((d) => d.id.startsWith('stone_'))).toHaveLength(stones.length);
    expect(decor.filter((d) => d.id.startsWith('leaf_'))).toHaveLength(leaves.length);
    expect(decor.some((d) => d.id === 'dandelion')).toBe(true);
  });

  it('scales stones to the footprint the ants walk around, and sets them on the ground', () => {
    for (const [i, stone] of GARDEN_PATCH.stones.entries()) {
      const placed = decor[i];
      expect(placed?.widthMm).toBe(stone.radiusMm * 2);
      expect(placed?.y).toBeLessThan(ground.terrain.heightAt(stone.x, stone.z));
    }
  });

  it('lays leaves on the ground', () => {
    const leaves = decor.filter((d) => d.id.startsWith('leaf_'));
    for (const leaf of leaves) {
      expect(leaf.y - ground.terrain.heightAt(leaf.x, leaf.z)).toBeCloseTo(0.3, 6);
    }
  });
});
