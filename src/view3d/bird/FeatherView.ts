import type { GroundVeil } from '../gfx/GardenVeil';
import { PlumageMaterial } from '../gfx/materials/PlumageMaterial';
import { type BufferGeometry, type Camera, Mesh, Quaternion, Vector3 } from '../gfx/three';
import { smoothstep } from '../shapes/noise';
import { addFeather, BirdMesh, carriedBy } from './BirdMesh';
import { mixed, PLUMAGE, shade } from './plumage';

const LONG_MM = 19;
/** A click hits it this near on the screen (its half height is 1). */
const CLICK = 0.045;

/** A breast feather the bird left on the ground (MV-02): grey down at its root, orange above. */
export class FeatherView {
  readonly mesh: Mesh<BufferGeometry, PlumageMaterial>;
  readonly #at = new Vector3();

  constructor(veil: GroundVeil | null) {
    this.mesh = new Mesh(featherShape(), new PlumageMaterial(veil));
    this.mesh.name = 'Feather';
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.visible = false;
  }

  /** At (x, y, z) on the ground, turned by `yaw`. */
  lay(x: number, y: number, z: number, yaw: number): void {
    this.mesh.visible = true;
    this.mesh.position.set(x, y + 1.6, z);
    this.mesh.rotation.set(0.1, yaw, 0.16);
  }

  hide(): void {
    this.mesh.visible = false;
  }

  /** Whether it is under (ndcX, ndcY). */
  hit(camera: Camera, ndcX: number, ndcY: number): boolean {
    if (!this.mesh.visible) return false;
    const at = this.#at.copy(this.mesh.position).project(camera);
    return at.z <= 1 && Math.hypot(ndcX - at.x, ndcY - at.y) < CLICK;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

function featherShape(): BufferGeometry {
  const shape = new BirdMesh();
  const feather = {
    at: new Vector3(0, 0, LONG_MM / 2),
    turn: new Quaternion(),
    lengthMm: LONG_MM,
    vanes: [3.8, 3.8] as const,
    bend: -3.2,
    droop: -0.8,
    colourAt: (_: number, along: number) =>
      shade(mixed(PLUMAGE.rim, PLUMAGE.breast, smoothstep(0.25, 0.75, along)), 0.75),
  };
  addFeather(shape, feather, carriedBy(0));
  return shape.build();
}
