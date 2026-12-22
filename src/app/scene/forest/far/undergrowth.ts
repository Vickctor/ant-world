import { FOREST_DETAIL } from '@content/forestDetail';
import { SeededRng } from '@domain/core/SeededRng';
import type { PropMesh } from '@view3d/garden/GardenPropsView';
import { addFlowerClump, addStrawberryPatch } from '../forestPlants';
import { addFern, addMoss, addMushroom } from '../forestShapes';
import type { PropGround } from '../groundProps';
import type { ModelCopy } from '../models/bakeModels';
import { litterCopy, litterUnder, strayFrom } from '../models/litterCopies';
import { branchCopy } from '../models/woodCopies';
import { PropMeshBuilder } from '../propMesh';
import type { ForestPlots } from './forestPlots';

const MM2_PER_M2 = 1e6;

/**
 * What grows on `region`'s floor while ants are in it (M7-02c3): moss, mushrooms, ferns
 * and flowers, from the region's own seed, so it looks the same every time.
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
  const { perM2, strawberryShare } = FOREST_DETAIL;
  const spots = (each: number) => plots.scatter(region, each * areaM2, rng);
  const own = (seed: number) => new SeededRng(seed);
  for (const s of spots(perM2.moss)) addMoss(mesh, ground, s.x, s.z, own(s.seed));
  for (const s of spots(perM2.mushrooms)) addMushroom(mesh, ground, s.x, s.z, own(s.seed));
  for (const s of spots(perM2.ferns)) addFern(mesh, ground, s.x, s.z, own(s.seed));
  for (const s of spots(perM2.flowerClumps)) {
    if (rng.float() < strawberryShare) addStrawberryPatch(mesh, ground, s.x, s.z, own(s.seed));
    else addFlowerClump(mesh, ground, s.x, s.z, own(s.seed));
  }
  return mesh.build();
}

const LITTER_SALT = 0x11_77e5;

/**
 * The leaves, needles, cones and branches on `region`'s floor (M7-03a): thick at its big trees'
 * feet, and strays elsewhere from the trees round about.
 */
export function regionLitter(plots: ForestPlots, region: number, layoutSeed: number): ModelCopy[] {
  const seed = layoutSeed ^ LITTER_SALT ^ Math.imul(region + 1, 0x9e3779b1);
  const rng = new SeededRng(seed >>> 0);
  const areaM2 = plots.regionMm ** 2 / MM2_PER_M2;
  const { perM2, litter, branches } = FOREST_DETAIL;
  const out: ModelCopy[] = [];
  for (const s of plots.scatter(region, (perM2.leaves / litter.leavesPerModel) * areaM2, rng)) {
    out.push(litterCopy(strayFrom(plots.trees, s.x, s.z, rng), s.x, s.z, rng));
  }
  for (const s of plots.scatter(region, branches.perM2 * areaM2, rng)) {
    out.push(branchCopy(s.x, s.z, rng));
  }
  for (const tree of plots.at(region).trees) {
    out.push(...litterUnder(tree, new SeededRng(tree.seed)));
  }
  return out;
}
