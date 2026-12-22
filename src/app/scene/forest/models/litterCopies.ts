import { FOREST_DETAIL } from '@content/forestDetail';
import type { Rng } from '@domain/core/Rng';
import type { ForestSapling } from '@domain/world/ForestLayout';
import { BIG_TREE_SPECIES, type BigTreeSpecies } from '@domain/world/forestSpecies';
import type { ModelCopy } from './bakeModels';
import type { ForestModelId } from './ForestModels';
import type { TreeFoot } from './woodCopies';

const LITTER_MODEL = {
  pine: 'litter_needles',
  oak: 'litter_oak',
  beech: 'litter_beech',
  birch: 'litter_birch',
} as const satisfies Record<BigTreeSpecies, ForestModelId>;
/** Under a wild fruit tree lie small yellow leaves, the birch's. */
const SAPLING_LITTER = {
  pine: 'pine',
  oak: 'oak',
  apple: 'birch',
  pear: 'birch',
} as const satisfies Record<ForestSapling['species'], BigTreeSpecies>;

/** How far a big tree's litter lies from its middle at the least, in its radii: past the bark. */
const FROM_RADII = 1.05;

/** A few leaves of `species` (a pine's needles) at (x, z). */
export function litterCopy(species: BigTreeSpecies, x: number, z: number, rng: Rng): ModelCopy {
  return lying(LITTER_MODEL[species], x, z, 0.8 + rng.float() * 0.45, rng);
}

/** The litter at a big tree's foot, thickest near it; cones too under a pine. */
export function litterUnder(tree: TreeFoot, rng: Rng): ModelCopy[] {
  const { perTrunkMm, radii, leavesPerModel, conesPerTrunkMm } = FOREST_DETAIL.litter;
  const out: ModelCopy[] = [];
  const spot = (): [number, number] => {
    const angle = rng.float() * Math.PI * 2;
    const far = tree.radiusMm * (FROM_RADII + (radii - FROM_RADII) * rng.float() ** 1.3);
    return [tree.x + Math.cos(angle) * far, tree.z + Math.sin(angle) * far];
  };
  const count = Math.round((tree.radiusMm * perTrunkMm) / leavesPerModel);
  for (let k = 0; k < count; k++) out.push(litterCopy(tree.species, ...spot(), rng));
  if (tree.species !== 'pine') return out;
  const cones = Math.round(tree.radiusMm * conesPerTrunkMm);
  for (let k = 0; k < cones; k++) {
    out.push(lying('cone_pine', ...spot(), 0.7 + rng.float() * 0.35, rng));
  }
  return out;
}

/** The leaves under a young tree. */
export function litterUnderSapling(sapling: ForestSapling, rng: Rng): ModelCopy[] {
  const { perSapling, saplingMm, leavesPerModel } = FOREST_DETAIL.litter;
  const species = SAPLING_LITTER[sapling.species];
  const out: ModelCopy[] = [];
  for (let k = 0; k < perSapling / leavesPerModel; k++) {
    const angle = rng.float() * Math.PI * 2;
    const far = saplingMm * rng.float() ** 0.8;
    const x = sapling.x + Math.cos(angle) * far;
    out.push(litterCopy(species, x, sapling.z + Math.sin(angle) * far, rng));
  }
  return out;
}

/** Whose leaf the wind left at (x, z): the nearest big tree's, or, far from any, one of them. */
export function strayFrom(
  trees: readonly TreeFoot[],
  x: number,
  z: number,
  rng: Rng,
): BigTreeSpecies {
  let nearest: number = FOREST_DETAIL.litter.crownMm;
  let species: BigTreeSpecies | null = null;
  for (const tree of trees) {
    const far = Math.hypot(tree.x - x, tree.z - z);
    if (far >= nearest) continue;
    nearest = far;
    species = tree.species;
  }
  return species ?? BIG_TREE_SPECIES[rng.int(BIG_TREE_SPECIES.length)] ?? 'oak';
}

function lying(id: ForestModelId, x: number, z: number, size: number, rng: Rng): ModelCopy {
  const yaw = rng.float() * Math.PI * 2;
  return { id, x, z, yaw, scale: [size, size, size], sinkMm: 0 };
}
