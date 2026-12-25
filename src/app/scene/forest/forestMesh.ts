import type { GardenGround } from '@domain/world/GardenGround';
import type { BufferGeometry } from '@view3d/gfx/three';
import type { Homes } from './life/homes';
import { PlantMesh } from './undergrowth/PlantMesh';
import { drawUndergrowth } from './undergrowth/undergrowthThings';

/**
 * The undergrowth round the garden's clearing (M7-02), or null without a forest; `homes`: takes
 * the places the small animals keep to (M7-04); `sparse`: with fewer leaves (the low tier).
 */
export function buildForestMesh(
  ground: GardenGround,
  homes: Homes | null = null,
  sparse = false,
): BufferGeometry | null {
  if (!ground.forest) return null;
  const mesh = new PlantMesh(sparse);
  drawUndergrowth(mesh, ground, ground.forest, homes);
  return mesh.build();
}
