import { SeededRng } from '@domain/core/SeededRng';
import type { ForestLayout, ForestSpot } from '@domain/world/ForestLayout';
import type { GardenGround } from '@domain/world/GardenGround';
import type { BufferGeometry } from '@view3d/gfx/three';
import type { PropGround } from './groundProps';
import { addFlowerClump, addStrawberryPatch } from './undergrowth/flowers';
import { PlantMesh } from './undergrowth/PlantMesh';
import { addFern, addMoss, addMushroom, addStone, type Planted } from './undergrowth/shapes';

/**
 * Draws the forest's undergrowth and stones (M7-01, MR-04) from its layout into `mesh`: every
 * thing's shape comes from its own seed, so the same forest looks the same in every game. The
 * trees, the bushes, the logs and the litter have models of their own (models/, M7-03a, M7-03b).
 */
function drawForest(mesh: PlantMesh, ground: PropGround, layout: ForestLayout): void {
  const each = <S extends ForestSpot>(
    spots: readonly S[],
    draw: (planted: Planted, spot: S) => void,
  ): void => {
    for (const spot of spots) {
      draw({ mesh, ground, x: spot.x, z: spot.z, rng: new SeededRng(spot.seed) }, spot);
    }
  };
  each(layout.stones, (planted, { radiusMm }) => addStone(planted, radiusMm));
  each(layout.flowerClumps, (planted, { species }) =>
    species === 'strawberry' ? addStrawberryPatch(planted) : addFlowerClump(planted),
  );
  each(layout.mushrooms, addMushroom);
  each(layout.ferns, addFern);
  each(layout.moss, addMoss);
}

/** The undergrowth round the garden's clearing (M7-02), or null without a forest. */
export function buildForestMesh(ground: GardenGround): BufferGeometry | null {
  const layout = ground.forest;
  if (!layout) return null;
  const { entrance } = ground.blueprint;
  const propGround: PropGround = {
    halfMm: ground.halfMm,
    entranceMm: [entrance.x, entrance.z],
    heightAt: (x, z) => ground.terrain.heightAt(x, z),
  };
  const mesh = new PlantMesh();
  drawForest(mesh, propGround, layout);
  return mesh.build();
}
