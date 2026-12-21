import { positionWorld, vertexColor } from 'three/tsl';
import { DoubleSide, MeshStandardNodeMaterial } from 'three/webgpu';
import type { GroundVeil } from '../GardenVeil';

/**
 * The merged props' material: vertex colours, both sides (leaves are thin); `veil` pales or
 * darkens what stands where no ant is (M7-02c3).
 */
export function createPropMaterial(veil: GroundVeil | null = null): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({
    side: DoubleSide,
    roughness: 0.85,
    metalness: 0,
  });
  if (veil) material.colorNode = veil.over(vertexColor().rgb, positionWorld.x, positionWorld.z);
  else material.vertexColors = true;
  return material;
}
