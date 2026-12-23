import type { GardenGround } from '@domain/world/GardenGround';
import { SoilPlug } from '@view3d/garden/SoilPlug';

/** The plug fills the hole out to this many hole radii, and rises this far over its rim (mm). */
const PLUG_RIM_SCALE = 1.4;
const PLUG_LUMP_MM = 0.5;

/**
 * The soil in the entrance hole (MS-07): from the hole's floor to a low lump over its rim, a
 * little wider than the hole.
 */
export function entrancePlug(ground: GardenGround): SoilPlug {
  const { x, z, holeRadiusMm } = ground.blueprint.entrance;
  const floor = ground.terrain.heightAt(x, z);
  const rim = ground.terrain.heightAt(x + holeRadiusMm * PLUG_RIM_SCALE, z);
  return new SoilPlug({
    x,
    y: floor,
    z,
    radiusMm: holeRadiusMm * PLUG_RIM_SCALE,
    heightMm: rim - floor + PLUG_LUMP_MM,
  });
}
