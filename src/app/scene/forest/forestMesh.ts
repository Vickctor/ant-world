import { SeededRng } from '@domain/core/SeededRng';
import type { ForestLayout, ForestSpot } from '@domain/world/ForestLayout';
import type { GardenGround } from '@domain/world/GardenGround';
import type { PropMesh } from '@view3d/garden/GardenPropsView';
import { addBush, addFlowerClump, addSapling, addStrawberryPatch } from './forestPlants';
import { addFern, addMoss, addMushroom } from './forestShapes';
import { addStone, type PropGround } from './groundProps';
import { PropMeshBuilder } from './propMesh';

/**
 * Draws the forest's stand-ins (M7-01, M7-02, ADR-0088) from its layout into `mesh`: every
 * thing's shape comes from its own seed, so the same forest looks the same in every game. The
 * trunks, the logs and the litter have models of their own (models/, M7-03a).
 */
export function drawForest(mesh: PropMeshBuilder, ground: PropGround, layout: ForestLayout): void {
  for (const sapling of layout.saplings) {
    addSapling(mesh, ground, sapling, new SeededRng(sapling.seed));
  }
  for (const bush of layout.bushes) addBush(mesh, ground, bush, new SeededRng(bush.seed));
  for (const stone of layout.stones) {
    addStone(mesh, ground, stone.x, stone.z, stone.radiusMm, new SeededRng(stone.seed));
  }
  for (const clump of layout.flowerClumps) {
    const rng = new SeededRng(clump.seed);
    if (clump.species === 'strawberry') addStrawberryPatch(mesh, ground, clump.x, clump.z, rng);
    else addFlowerClump(mesh, ground, clump.x, clump.z, rng);
  }
  each(layout.mushrooms, (s, rng) => addMushroom(mesh, ground, s.x, s.z, rng));
  each(layout.ferns, (s, rng) => addFern(mesh, ground, s.x, s.z, rng));
  each(layout.moss, (s, rng) => addMoss(mesh, ground, s.x, s.z, rng));
}

function each(
  spots: readonly ForestSpot[],
  draw: (spot: ForestSpot, rng: SeededRng) => void,
): void {
  for (const spot of spots) draw(spot, new SeededRng(spot.seed));
}

/** The forest round the garden's clearing as one mesh (M7-02), or null without a forest. */
export function buildForestMesh(ground: GardenGround): PropMesh | null {
  const layout = ground.forest;
  if (!layout) return null;
  const { entrance } = ground.blueprint;
  const propGround: PropGround = {
    halfMm: ground.halfMm,
    entranceMm: [entrance.x, entrance.z],
    heightAt: (x, z) => ground.terrain.heightAt(x, z),
  };
  const mesh = new PropMeshBuilder();
  drawForest(mesh, propGround, layout);
  return mesh.build();
}
