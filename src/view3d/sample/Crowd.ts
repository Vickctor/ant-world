import { type AntPart, buildAntParts } from '../crowd/antParts';
import { Group, InstancedMesh, type Material, type Matrix4 } from '../gfx/three';

/** Limb parts come in pairs, the trunk's once per ant. */
const SINGLE: readonly AntPart[] = ['mesosoma', 'head', 'gaster'];

/** Ants drawn at one level of detail: an instanced mesh per body part, refilled every frame. */
export class Crowd {
  readonly object = new Group();
  /** Ants drawn this way in this frame. */
  ants = 0;
  readonly #parts = new Map<AntPart, InstancedMesh>();

  constructor(material: Material, capacity: number, detail: number) {
    for (const [part, geometry] of buildAntParts(detail)) {
      const count = SINGLE.includes(part) ? capacity : capacity * 2;
      const mesh = new InstancedMesh(geometry, material, count);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.#parts.set(part, mesh);
      this.object.add(mesh);
    }
  }

  begin(): void {
    this.ants = 0;
    for (const mesh of this.#parts.values()) mesh.count = 0;
  }

  add(part: AntPart, matrix: Matrix4): void {
    const mesh = this.#parts.get(part);
    if (mesh) mesh.setMatrixAt(mesh.count++, matrix);
  }

  end(): void {
    this.object.visible = this.ants > 0;
    for (const mesh of this.#parts.values()) mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    for (const mesh of this.#parts.values()) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
  }
}
