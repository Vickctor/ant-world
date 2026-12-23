import { SeededRng } from '@domain/core/SeededRng';
import type { BigForest } from '@domain/world/BigForest';
import type { ForestSpot } from '@domain/world/ForestLayout';
import { DETAIL_PAST, DETAIL_UNSEEN, type DetailLevel } from '@domain/world/ForestRegions';
import type { PropMesh } from '@view3d/garden/GardenPropsView';
import type { TerrainMesh } from '@view3d/garden/TerrainView';
import { buildFarGround, farPropGround } from '../../scene/forest/farForestMesh';
import type { PropGround } from '../../scene/forest/groundProps';
import { addStone } from './groundProps';
import { PropMeshBuilder } from './propMesh';
import { drawStandInPlants } from './standInPlants';
import { drawLandmarks } from './standInWood';

/** Which level a ground point is drawn with, and how wide its levels' patches are (mm). */
export interface DetailLevels {
  readonly regionMm: number;
  at(x: number, z: number): DetailLevel;
}

/** How dark each level's veil makes it (ADR-0090): dark unseen, thin seen long ago. */
const VEIL = [0.36, 0.74, 1] as const;

/** The big forest's meshes beyond the fine one: its ground and its things by detail level. */
export interface BigForestMeshes {
  readonly ground: TerrainMesh;
  /** Unseen: the big trees and the logs, dark. */
  readonly unseen: PropMesh;
  /** Seen long ago: trees, saplings, logs, bushes and stones, under a thin veil. */
  readonly past: PropMesh;
  readonly ms: number;
}

/**
 * Builds the 20 × 20 m forest's stand-in meshes (M7-02b) for the detail `map`: what a region
 * shows follows its level; the fine forest in the middle is drawn by the scene as before.
 */
export function buildBigForest(forest: BigForest, map: DetailLevels): BigForestMeshes {
  const start = performance.now();
  const unseen = new PropMeshBuilder();
  const past = new PropMeshBuilder();
  const ground = farPropGround(forest);
  drawLandmarks(forest, ground, (x, z) => {
    const level = map.at(x, z);
    if (level === DETAIL_UNSEEN) return unseen;
    return level === DETAIL_PAST ? past : null;
  });
  const { saplings, bushes, stones } = forest.layout;
  const seen = ({ x, z }: { x: number; z: number }) => map.at(x, z) === DETAIL_PAST;
  drawStandInPlants(past, ground, {
    saplings: saplings.filter(seen),
    bushes: bushes.filter(seen),
  });
  drawStones(past, ground, stones.filter(seen));
  return {
    ground: buildFarGround(forest, (x, z) => veilAt(map, x, z)),
    unseen: veiled(unseen.build(), DETAIL_UNSEEN),
    past: veiled(past.build(), DETAIL_PAST),
    ms: performance.now() - start,
  };
}

function drawStones(
  mesh: PropMeshBuilder,
  ground: PropGround,
  stones: readonly ForestSpot[],
): void {
  for (const stone of stones) {
    addStone(mesh, ground, stone.x, stone.z, stone.radiusMm, new SeededRng(stone.seed));
  }
}

/** Darkens a mesh's colours by its level's veil. */
function veiled(mesh: PropMesh, level: DetailLevel): PropMesh {
  const shade = VEIL[level];
  const { colors } = mesh;
  for (let k = 0; k < colors.length; k++) colors[k] = Math.round((colors[k] ?? 0) * shade);
  return mesh;
}

const CORNERS = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;

/** The mean veil of the regions round (x, z), so the baked veil's edge is soft. */
function veilAt(map: DetailLevels, x: number, z: number): number {
  const soft = map.regionMm / 2;
  let shade = 0;
  for (const [dx, dz] of CORNERS) shade += VEIL[map.at(x + dx * soft, z + dz * soft)];
  return shade / CORNERS.length;
}
