import { SeededRng } from '@domain/core/SeededRng';
import type { ForestLayout, ForestSpot } from '@domain/world/ForestLayout';
import type { PropGround } from '../../scene/forest/groundProps';
import { addFlowerClump, addStrawberryPatch } from './forestPlants';
import { addFern, addMoss, addMushroom } from './forestShapes';
import { addStone } from './groundProps';
import type { PropMeshBuilder } from './propMesh';

/**
 * Draws the forest's stand-ins (M7-01, M7-02, ADR-0088) from its layout into `mesh`: every
 * thing's shape comes from its own seed, so the same forest looks the same in every game. The
 * trees, the bushes, the logs and the litter have models of their own (models/, M7-03a, M7-03b).
 */
export function drawForest(mesh: PropMeshBuilder, ground: PropGround, layout: ForestLayout): void {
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
