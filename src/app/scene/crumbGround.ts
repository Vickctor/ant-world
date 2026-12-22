import type { GardenGround } from '@domain/world/GardenGround';
import type { CrumbGround } from '@view3d/garden/CrumbView';

/** The clearing's crumbs lie this far round the entrance (mm)… */
const REACH_MM = 120;
/** …where at most this much of the ground is lawn. */
const MAX_LAWN = 0.35;
const BESIDE_MM = 1;

/** Where loose soil lies on the garden's ground (MR-02): not on stones, plants or the lawn. */
export function crumbGround(ground: GardenGround): CrumbGround {
  const { entrance } = ground.blueprint;
  return {
    entrance,
    reachMm: REACH_MM,
    heightAt: (x, z) => ground.terrain.heightAt(x, z),
    bare: (x, z) =>
      ground.lawn(x, z) < MAX_LAWN &&
      ground.obstacles.every((o) => Math.hypot(o.x - x, o.z - z) > o.radius + BESIDE_MM),
  };
}
