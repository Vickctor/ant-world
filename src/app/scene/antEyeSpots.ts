import { NEST_SLICE } from '@content/blueprints/nestSlice';
import type { GardenGround } from '@domain/world/GardenGround';
import type { AntEyePose } from '@view3d/scene/AntEyeRig';
import type { SceneView } from '@view3d/scene/ViewSwitcher';

/** The places the ant's-eye view is judged at (M9-01). */
export const ANT_EYE_SPOTS = ['clearing', 'grass', 'stalk', 'tunnel', 'chamber'] as const;
export type AntEyeSpot = (typeof ANT_EYE_SPOTS)[number];

export interface AntEyePlace {
  readonly view: SceneView;
  readonly pose: AntEyePose;
}

/** How far from the entrance and from a stalk it stands (mm). */
const FROM_ENTRANCE_MM = 42;
const FROM_STALK_MM = 78;

/** Where the eye stands at `spot`, and what it looks at. */
export function antEyePlace(spot: AntEyeSpot, ground: GardenGround): AntEyePlace {
  const { entrance, plants } = ground.blueprint;
  if (spot === 'tunnel') return nestPlace(70, 12.7, 1.35, -0.1);
  if (spot === 'chamber')
    return nestPlace(NEST_SLICE.chambers[0].centre[0], NEST_SLICE.chambers[0].centre[1], 1.2, 0);
  if (spot === 'clearing') {
    const pose = { x: entrance.x, z: entrance.z + FROM_ENTRANCE_MM, yaw: 0, pitch: 0.05 };
    return { view: 'garden', pose };
  }
  const plant = plants[0] ?? { x: 0, z: 0 };
  if (spot === 'stalk') {
    return {
      view: 'garden',
      pose: { x: plant.x, z: plant.z + FROM_STALK_MM, yaw: 0, pitch: 0.42 },
    };
  }
  return { view: 'garden', pose: { x: -60, z: -40, yaw: 0.8, pitch: 0.08 } };
}

/** In the nest at voxel (`x`, `depth`), in the middle of the cavity; the slice's front is z = 0. */
function nestPlace(x: number, depth: number, yaw: number, pitch: number): AntEyePlace {
  const { voxelMm, widthVoxels, depthVoxels, tunnelDepthVoxels } = NEST_SLICE;
  return {
    view: 'slice',
    pose: {
      x: (x + 0.5 - widthVoxels / 2) * voxelMm,
      y: (depthVoxels - depth) * voxelMm,
      z: (-tunnelDepthVoxels / 2) * voxelMm,
      yaw,
      pitch,
    },
  };
}
