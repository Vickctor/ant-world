import { SeededRng } from '@domain/core/SeededRng';
import type { ForestLayout, ForestSpot } from '@domain/world/ForestLayout';
import type { GardenGround } from '@domain/world/GardenGround';
import type { PropGround } from '../groundProps';
import type { Homes } from '../life/homes';
import { addClearingThings } from './clearingThings';
import { addFlowerClump, addStrawberryPatch } from './flowers';
import type { PlantDraw } from './PlantDraw';
import { addFern, addMoss, addMushroom, addStone, type Planted } from './shapes';

/**
 * Draws all that grows and lies in the 2 m forest and on its clearing onto `mesh`; `homes`:
 * takes the places the small animals keep to (M7-04).
 */
export function drawUndergrowth(
  mesh: PlantDraw,
  ground: GardenGround,
  layout: ForestLayout,
  homes: Homes | null = null,
): void {
  const { entrance } = ground.blueprint;
  const propGround: PropGround = {
    halfMm: ground.halfMm,
    entranceMm: [entrance.x, entrance.z],
    heightAt: (x, z) => ground.terrain.heightAt(x, z),
  };
  drawForest(mesh, propGround, layout, homes);
  addClearingThings(mesh, propGround, ground);
}

/**
 * Draws the forest's undergrowth and stones (M7-01, MR-04) from its layout into `mesh`: every
 * thing's shape comes from its own seed, so the same forest looks the same in every game. The
 * trees, the bushes, the logs and the litter have models of their own (models/, M7-03a, M7-03b).
 */
function drawForest(
  mesh: PlantDraw,
  ground: PropGround,
  layout: ForestLayout,
  homes: Homes | null,
): void {
  const each = <S extends ForestSpot>(
    spots: readonly S[],
    draw: (planted: Planted, spot: S) => void,
  ): void => {
    for (const spot of spots) {
      const { x, z, seed } = spot;
      draw({ mesh, ground, x, z, seed, rng: new SeededRng(seed) }, spot);
    }
  };
  each(layout.stones, (planted, { radiusMm }) => addStone(planted, radiusMm));
  each(layout.flowerClumps, (planted, { species, seed }) => {
    if (species === 'strawberry') addStrawberryPatch(planted);
    else {
      const [x, y, z] = addFlowerClump(planted);
      homes?.flowers.push({ x, y, z, seed });
    }
  });
  each(layout.mushrooms, addMushroom);
  each(layout.ferns, addFern);
  each(layout.moss, (planted) => addMoss(planted));
  for (const { x, z, seed } of [...layout.mushrooms, ...layout.moss]) {
    homes?.damp.push({ x, y: ground.heightAt(x, z), z, seed });
  }
}
