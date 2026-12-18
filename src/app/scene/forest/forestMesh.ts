import { SeededRng } from '@domain/core/SeededRng';
import type { ForestLayout, ForestSpot } from '@domain/world/ForestLayout';
import type { GardenGround } from '@domain/world/GardenGround';
import type { PropMesh } from '@view3d/garden/GardenPropsView';
import { addBush, addFlowerClump, addSapling, addStrawberryPatch } from './forestPlants';
import {
  addCones,
  addFern,
  addLeavesAround,
  addLog,
  addMoss,
  addMushroom,
  addTrunk,
  OAK_BARK,
} from './forestShapes';
import { addStone, type PropGround } from './groundProps';
import { PropMeshBuilder } from './propMesh';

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
 * Draws the forest's stand-ins (M7-01, M7-02, ADR-0088) from its layout into `mesh`: every
 * thing's shape comes from its own seed, so the same forest looks the same in every game.
 * Litter lies thick at the trees' feet and thin elsewhere. `inForest` keeps the stray leaves
 * off the clearing.
 */
export function drawForest(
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
    // Cones under a pine; an oak's acorns are food, and fall in their season (M5-02f).
    if (!oak) addCones(mesh, ground, litter, Math.round(trunk.radiusMm * CONES_PER_TRUNK_MM), rng);
  }
  for (const sapling of layout.saplings) {
    const rng = new SeededRng(sapling.seed);
    addSapling(mesh, ground, sapling, rng);
    const under = { x: sapling.x, z: sapling.z, radius: SAPLING_LITTER_MM };
    addLeavesAround(mesh, ground, under, LITTER_PER_SAPLING, rng);
  }
  for (const log of layout.logs) addLog(mesh, ground, log);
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
  const half = ground.halfMm;
  const stray = Math.round((STRAY_LEAVES_PER_M2 * 4 * half * half) / 1e6);
  const all = { x: 0, z: 0, radius: half * Math.SQRT2 };
  addLeavesAround(mesh, ground, all, stray, new SeededRng(STRAY_SEED), inForest);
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
  drawForest(mesh, propGround, layout, (x, z) => ground.inForest(x, z));
  return mesh.build();
}
