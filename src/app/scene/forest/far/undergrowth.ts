import { FOREST_DETAIL } from '@content/forestDetail';
import { SeededRng } from '@domain/core/SeededRng';
import type { PropMesh } from '@view3d/garden/GardenPropsView';
import { addFlowerClump, addStrawberryPatch } from '../forestPlants';
import { addFern, addLeavesAround, addMoss, addMushroom } from '../forestShapes';
import { addFallenLeaf, type PropGround } from '../groundProps';
import { PropMeshBuilder } from '../propMesh';
import type { ForestPlots } from './forestPlots';

const MM2_PER_M2 = 1e6;

/**
 * What grows on `region`'s floor while ants are in it (M7-02c3): litter, moss, mushrooms,
 * ferns and flowers, from the region's own seed, so it looks the same every time.
 */
export function buildUndergrowth(
  plots: ForestPlots,
  ground: PropGround,
  region: number,
  layoutSeed: number,
): PropMesh {
  const mesh = new PropMeshBuilder();
  const rng = new SeededRng((layoutSeed ^ Math.imul(region + 1, 0x9e3779b1)) >>> 0);
  const areaM2 = plots.regionMm ** 2 / MM2_PER_M2;
  const { perM2, litter, strawberryShare } = FOREST_DETAIL;
  const spots = (each: number) => plots.scatter(region, each * areaM2, rng);
  const own = (seed: number) => new SeededRng(seed);
  for (const s of spots(perM2.leaves)) addFallenLeaf(mesh, ground, s.x, s.z, own(s.seed));
  for (const s of spots(perM2.moss)) addMoss(mesh, ground, s.x, s.z, own(s.seed));
  for (const s of spots(perM2.mushrooms)) addMushroom(mesh, ground, s.x, s.z, own(s.seed));
  for (const s of spots(perM2.ferns)) addFern(mesh, ground, s.x, s.z, own(s.seed));
  for (const s of spots(perM2.flowerClumps)) {
    if (rng.float() < strawberryShare) addStrawberryPatch(mesh, ground, s.x, s.z, own(s.seed));
    else addFlowerClump(mesh, ground, s.x, s.z, own(s.seed));
  }
  for (const tree of plots.at(region).trees) {
    const foot = { x: tree.x, z: tree.z, radius: tree.radiusMm * litter.radii };
    const leaves = Math.round(tree.radiusMm * litter.perTrunkMm);
    addLeavesAround(mesh, ground, foot, leaves, own(tree.seed));
  }
  return mesh.build();
}
