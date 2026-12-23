import { SeededRng } from '@domain/core/SeededRng';
import type { BigForest } from '@domain/world/BigForest';
import type { ForestLayout } from '@domain/world/ForestLayout';
import type { PropGround } from '../../scene/forest/groundProps';
import { addCones, addLeavesAround, addLog, addTrunk, OAK_BARK } from './forestShapes';
import type { PropMeshBuilder } from './propMesh';

/** Leaves and cones at the foot of one big trunk, by its radius (per mm). */
const LITTER_PER_TRUNK_MM = 2;
const CONES_PER_TRUNK_MM = 0.25;
/** Leaves under a sapling's crown, and how far they lie (mm). */
const LITTER_PER_SAPLING = 30;
const SAPLING_LITTER_MM = 75;
/** Leaves scattered anywhere in the forest, per square metre. */
const STRAY_LEAVES_PER_M2 = 40;
const STRAY_SEED = 0x5eaf;

/**
 * The measurement scene's trunks, logs and litter (M7-01, `?spike=garden`): the stand-ins the
 * game drew before the models of M7-03a, kept so its numbers stay comparable.
 */
export function drawStandInWood(
  mesh: PropMeshBuilder,
  ground: PropGround,
  layout: ForestLayout,
  inForest: (x: number, z: number) => boolean,
): void {
  for (const trunk of layout.trunks) {
    const rng = new SeededRng(trunk.seed);
    const foot = { x: trunk.x, z: trunk.z, radius: trunk.radiusMm };
    const oak = trunk.species === 'oak';
    addTrunk(mesh, ground, foot, rng, oak ? OAK_BARK : undefined);
    const litter = { ...foot, radius: trunk.radiusMm * 4 };
    addLeavesAround(mesh, ground, litter, Math.round(trunk.radiusMm * LITTER_PER_TRUNK_MM), rng);
    if (!oak) addCones(mesh, ground, litter, Math.round(trunk.radiusMm * CONES_PER_TRUNK_MM), rng);
  }
  for (const sapling of layout.saplings) {
    const under = { x: sapling.x, z: sapling.z, radius: SAPLING_LITTER_MM };
    addLeavesAround(mesh, ground, under, LITTER_PER_SAPLING, new SeededRng(sapling.seed));
  }
  for (const log of layout.logs) addLog(mesh, ground, log);
  const half = ground.halfMm;
  const stray = Math.round((STRAY_LEAVES_PER_M2 * 4 * half * half) / 1e6);
  const all = { x: 0, z: 0, radius: half * Math.SQRT2 };
  addLeavesAround(mesh, ground, all, stray, new SeededRng(STRAY_SEED), inForest);
}

/** Draws each big tree and log into the mesh `into` gives for its place. */
export function drawLandmarks(
  forest: BigForest,
  ground: PropGround,
  into: (x: number, z: number) => PropMeshBuilder | null,
): void {
  const { layout } = forest;
  for (const tree of layout.trees) {
    const mesh = into(tree.x, tree.z);
    const foot = { x: tree.x, z: tree.z, radius: tree.radiusMm };
    const bark = tree.species === 'oak' ? OAK_BARK : undefined;
    if (mesh) addTrunk(mesh, ground, foot, new SeededRng(tree.seed), bark);
  }
  for (const log of layout.logs) {
    const mesh = into(log.x, log.z);
    if (mesh) addLog(mesh, ground, log);
  }
}
