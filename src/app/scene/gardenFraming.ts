import type { GardenGround } from '@domain/world/GardenGround';
import { type GardenCameraPose, GardenCameraRig } from '@view3d/scene/GardenCameraRig';
import type { LightingAim } from '@view3d/scene/LightingRig';

const GARDEN_LIMITS = {
  /** So close that an ant is a fifth of the picture wide (MR-03). */
  minDistanceMm: 22,
  minPitch: 0.2,
  maxPitch: 1.45,
} as const;
/**
 * The farthest the camera goes: over the old patch 1.1 m; over the forest (M7-02) far enough
 * to see most of it at once, at this many times its half side.
 */
const GARDEN_MAX_DISTANCE_MM = 1_100;
const GARDEN_MAX_DISTANCE_PER_HALF = 2.4;

/** The camera of a new game: the whole patch, a little from the side, the entrance in front. */
const GARDEN_START: Omit<GardenCameraPose, 'targetX' | 'targetZ'> = {
  yaw: 0.35,
  pitch: 0.72,
  distance: 620,
};

const GARDEN_SUN: readonly [number, number, number] = [260, 620, 330];
/**
 * The share of the patch's side the garden's largest shadowed area reaches; it follows the
 * camera, and close to the ground it is much smaller (MR-01).
 */
const GARDEN_SHADOW_SHARE = 1.2;

/** The old garden patch's side: the forest's clearing (M7-02). */
function patchSizeMm(ground: GardenGround): number {
  return ground.blueprint.forest?.patchMm ?? ground.blueprint.sizeMm;
}

/** The garden's light: over the whole patch. */
export function gardenAim(ground: GardenGround): LightingAim {
  return {
    target: [0, 0, 0],
    sunOffset: GARDEN_SUN,
    shadowHalfExtentMm: patchSizeMm(ground) * GARDEN_SHADOW_SHARE,
  };
}

/**
 * The garden's camera, starting over the patch's middle, half way to the entrance. It slides over
 * the whole 20 m forest where there is one (M7-02d).
 */
export function gardenCameraRig(ground: GardenGround): GardenCameraRig {
  const { sizeMm, entrance } = ground.blueprint;
  // Out over the whole 20 m forest where there is one (M7-02c).
  const reachMm = ground.outer?.halfMm ?? sizeMm / 2;
  const maxDistanceMm = Math.max(GARDEN_MAX_DISTANCE_MM, reachMm * GARDEN_MAX_DISTANCE_PER_HALF);
  return new GardenCameraRig(
    { halfMm: reachMm, maxDistanceMm, ...GARDEN_LIMITS },
    (x, z) => ground.heightAt(x, z),
    { targetX: entrance.x * 0.5, targetZ: entrance.z * 0.5, ...GARDEN_START },
  );
}
