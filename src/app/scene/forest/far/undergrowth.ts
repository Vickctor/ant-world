import { FOREST_DETAIL } from '@content/forestDetail';
import { SeededRng } from '@domain/core/SeededRng';
import type { AreaPlant, ForestAreas } from '@domain/world/ForestAreas';
import type { ForestSpot } from '@domain/world/ForestLayout';
import type { BufferGeometry } from '@view3d/gfx/three';
import type { PropGround } from '../groundProps';
import type { Homes } from '../life/homes';
import type { ModelCopy } from '../models/bakeModels';
import { litterCopy, litterUnder, strayFrom } from '../models/litterCopies';
import { branchCopy } from '../models/woodCopies';
import { addFlowerClump, addStrawberryPatch } from '../undergrowth/flowers';
import { PlantMesh } from '../undergrowth/PlantMesh';
import { addFern, addMoss, addMushroom, type Planted } from '../undergrowth/shapes';
import type { ForestPlots } from './forestPlots';

const MM2_PER_M2 = 1e6;

/** What a region's undergrowth is drawn from. */
export interface UndergrowthPlan {
  readonly plots: ForestPlots;
  readonly ground: PropGround;
  readonly layoutSeed: number;
  /** The forest's ferny, mossy and flowery parts (M7-04); null: the same everywhere. */
  readonly areas: ForestAreas | null;
}

/**
 * What grows on `region`'s floor while ants are in it (M7-02c3): moss, mushrooms, ferns
 * and flowers, from the region's own seed, so it looks the same every time; `homes`: takes the
 * places the small animals keep to (M7-04).
 */
export function buildUndergrowth(
  plan: UndergrowthPlan,
  region: number,
  homes: Homes | null = null,
): BufferGeometry | null {
  const { ground } = plan;
  const mesh = new PlantMesh();
  const rng = new SeededRng((plan.layoutSeed ^ Math.imul(region + 1, 0x9e3779b1)) >>> 0);
  const spots = (plant: AreaPlant) => sprouting(plan, region, plant, rng);
  const at = ({ x, z, seed }: ForestSpot): Planted => ({
    ...{ mesh, ground, x, z, seed },
    rng: new SeededRng(seed),
  });
  const damp = ({ x, z, seed }: ForestSpot) =>
    homes?.damp.push({ x, y: ground.heightAt(x, z), z, seed });
  for (const s of spots('moss')) {
    addMoss(at(s));
    damp(s);
  }
  for (const s of spots('mushrooms')) {
    addMushroom(at(s));
    damp(s);
  }
  for (const s of spots('ferns')) addFern(at(s));
  for (const s of spots('flowerClumps')) {
    if (rng.float() < FOREST_DETAIL.strawberryShare) addStrawberryPatch(at(s));
    else {
      const [x, y, z] = addFlowerClump(at(s));
      homes?.flowers.push({ x, y, z, seed: s.seed });
    }
  }
  return mesh.build();
}

/** Where `region`'s plants of one kind stand, as thick as its areas have them. */
function sprouting(
  { plots, areas }: UndergrowthPlan,
  region: number,
  plant: AreaPlant,
  rng: SeededRng,
): ForestSpot[] {
  const usual = (FOREST_DETAIL.perM2[plant] * plots.regionMm ** 2) / MM2_PER_M2;
  if (!areas) return plots.scatter(region, usual, rng);
  return plots
    .scatter(region, usual * areas.thickest(plant), rng)
    .filter(({ x, z }) => areas.grows(plant, x, z, rng.float()));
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
