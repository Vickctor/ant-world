import { FOREST_DETAIL } from '@content/forestDetail';
import { mix32 } from '@domain/core/hash';
import type { Rng } from '@domain/core/Rng';
import { SeededRng } from '@domain/core/SeededRng';
import type { ForestLog, ForestSpot } from '@domain/world/ForestLayout';
import type { BigTreeSpecies } from '@domain/world/forestSpecies';
import type { ModelCopy } from './bakeModels';
import type { ForestModelId } from './ForestModels';

/** The big trunks rise out of the picture; their tops fade out (ForestMaterial). */
export const TRUNK_TOP_MM = 1_800;

/** The models' own sizes (assets-src/recipes/forest_trees.py, forest_deadwood.py). */
const TRUNK_RADIUS = 100;
const LOG_LENGTH = 340;
const LOG_RADIUS = 33;
const TRUNK_SINK_MM = 3;
const LOG_SINK_MM = 2;
const STUMP_SALT = 0x5700;

const TRUNK_MODEL = {
  pine: 'trunk_pine',
  oak: 'trunk_oak',
  beech: 'trunk_beech',
  birch: 'trunk_birch',
} as const satisfies Record<BigTreeSpecies, ForestModelId>;

/** A big tree as the forest's views need it: the 2 m forest's trunks and the 20 m one's trees. */
export interface TreeFoot extends ForestSpot {
  readonly species: BigTreeSpecies;
}

/** A big tree's trunk and roots. */
export function trunkCopy(tree: TreeFoot): ModelCopy {
  const size = tree.radiusMm / TRUNK_RADIUS;
  return {
    id: TRUNK_MODEL[tree.species],
    x: tree.x,
    z: tree.z,
    yaw: share(tree.seed) * Math.PI * 2,
    scale: [size, size, size],
    sinkMm: TRUNK_SINK_MM,
    topMm: TRUNK_TOP_MM,
  };
}

/**
 * A fallen log, stretched to its length and thickness; some still lie by the broken stump, which
 * stands on the log's own end, where the ants walk round it anyway.
 */
export function logCopies(log: ForestLog): ModelCopy[] {
  const thick = log.thickMm / LOG_RADIUS;
  const lying: ModelCopy = {
    id: log.seed % 2 === 0 ? 'log_mossy' : 'log_hollow',
    x: log.x,
    z: log.z,
    yaw: log.yaw,
    scale: [log.lengthMm / LOG_LENGTH, thick, thick],
    sinkMm: LOG_SINK_MM,
  };
  if (share(log.seed ^ STUMP_SALT) >= FOREST_DETAIL.stumpShare) return [lying];
  const stump: ModelCopy = {
    id: 'stump_broken',
    x: log.x - (Math.cos(log.yaw) * log.lengthMm) / 2,
    z: log.z - (Math.sin(log.yaw) * log.lengthMm) / 2,
    yaw: share(log.seed) * Math.PI * 2,
    scale: [thick, thick * 1.25, thick],
    sinkMm: LOG_SINK_MM,
  };
  return [lying, stump];
}

/** A fallen branch at (x, z). */
export function branchCopy(x: number, z: number, rng: Rng): ModelCopy {
  const size = 0.7 + rng.float() * 0.7;
  return {
    id: rng.float() < 0.5 ? 'branch_forked' : 'branch_dry',
    x,
    z,
    yaw: rng.float() * Math.PI * 2,
    scale: [size, size, size],
    sinkMm: 0.6,
  };
}

/** The branches broken off a big tree, lying round its foot. */
export function branchesUnder(tree: TreeFoot): ModelCopy[] {
  const rng = new SeededRng(mix32(tree.seed ^ 0xb7a) & 0x7fffffff);
  const out: ModelCopy[] = [];
  for (let k = 0; k < FOREST_DETAIL.branches.perTree; k++) {
    const angle = rng.float() * Math.PI * 2;
    const far = tree.radiusMm * (2 + rng.float() * 3);
    out.push(branchCopy(tree.x + Math.cos(angle) * far, tree.z + Math.sin(angle) * far, rng));
  }
  return out;
}

/** A steady 0 … 1 value from a thing's seed. */
export function share(seed: number): number {
  return mix32(seed >>> 0) / 0x1_0000_0000;
}
