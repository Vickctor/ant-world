import type { GroundVeil } from '../gfx/GardenVeil';
import { CritterMaterial } from '../gfx/materials/CritterMaterial';
import {
  type BufferGeometry,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
} from '../gfx/three';

/** All the small animals of one kind (M7-04), written anew every frame, in one draw. */
export class CritterCrowd {
  readonly mesh: Mesh;
  readonly capacity: number;
  readonly #geometry = new InstancedBufferGeometry();
  readonly #place: InstancedBufferAttribute;
  readonly #pose: InstancedBufferAttribute;
  readonly #tint: InstancedBufferAttribute;
  readonly #material: CritterMaterial;
  #count = 0;

  /** `opacity` under 1: it is seen through (a drop). */
  constructor(
    shape: BufferGeometry,
    capacity: number,
    veil: GroundVeil | null,
    roughness: number,
    opacity = 1,
  ) {
    this.capacity = capacity;
    this.#geometry.index = shape.index;
    for (const name of ['position', 'normal', 'shade', 'part']) {
      this.#geometry.setAttribute(name, shape.getAttribute(name));
    }
    const moving = (size: number) => {
      const made = new InstancedBufferAttribute(new Float32Array(capacity * size), size);
      made.setUsage(DynamicDrawUsage);
      return made;
    };
    this.#place = moving(4);
    this.#pose = moving(2);
    this.#tint = moving(3);
    this.#geometry.setAttribute('iPlace', this.#place);
    this.#geometry.setAttribute('iPose', this.#pose);
    this.#geometry.setAttribute('iTint', this.#tint);
    this.#geometry.instanceCount = 0;
    this.#material = new CritterMaterial(veil, roughness);
    if (opacity < 1) {
      this.#material.transparent = true;
      this.#material.opacity = opacity;
    }
    this.mesh = new Mesh(this.#geometry, this.#material);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.visible = false;
  }

  get count(): number {
    return this.#count;
  }

  /** Starts the frame's animals anew. */
  clear(): void {
    this.#count = 0;
  }

  /** One animal, `size` times its own size, its wings `wings` up (rad). */
  add(x: number, y: number, z: number, yaw: number, size: number, wings: number): number {
    const k = this.#count;
    if (k >= this.capacity) return -1;
    this.#place.setXYZW(k, x, y, z, yaw);
    this.#pose.setXY(k, size, wings);
    this.#count++;
    return k;
  }

  tint(k: number, [r, g, b]: readonly [number, number, number]): void {
    this.#tint.setXYZ(k, r, g, b);
  }

  /** Sends the frame's animals up. */
  flush(): void {
    this.#geometry.instanceCount = this.#count;
    this.mesh.visible = this.#count > 0;
    if (this.#count === 0) return;
    this.#place.needsUpdate = true;
    this.#pose.needsUpdate = true;
    this.#tint.needsUpdate = true;
  }

  dispose(): void {
    this.#geometry.dispose();
    this.#material.dispose();
  }
}
