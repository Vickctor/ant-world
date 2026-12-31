import { GlowMaterial } from '../gfx/materials/GlowMaterial';
import {
  BufferAttribute,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
} from '../gfx/three';

/** Drawn after the ground, the plants and the dust. */
const RENDER_ORDER = 8;

/** The fireflies' lights (MV-03), written anew every frame, in one draw. */
export class GlowView {
  readonly mesh: Mesh;
  readonly #geometry = new InstancedBufferGeometry();
  readonly #glow: InstancedBufferAttribute;
  readonly #size: InstancedBufferAttribute;
  readonly #material = new GlowMaterial();
  readonly #capacity: number;
  #count = 0;

  constructor(capacity: number) {
    this.#capacity = capacity;
    const corners = new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]);
    this.#geometry.setAttribute('position', new BufferAttribute(new Float32Array(12), 3));
    this.#geometry.setAttribute('corner', new BufferAttribute(corners, 2));
    this.#geometry.setIndex([0, 1, 2, 0, 2, 3]);
    this.#glow = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.#size = new InstancedBufferAttribute(new Float32Array(capacity), 1);
    for (const attribute of [this.#glow, this.#size]) attribute.setUsage(DynamicDrawUsage);
    this.#geometry.setAttribute('iGlow', this.#glow);
    this.#geometry.setAttribute('iSize', this.#size);
    this.#geometry.instanceCount = 0;
    this.mesh = new Mesh(this.#geometry, this.#material);
    this.mesh.name = 'Glow';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = RENDER_ORDER;
    this.mesh.visible = false;
  }

  get count(): number {
    return this.#count;
  }

  /** Starts the frame's lights anew. */
  clear(): void {
    this.#count = 0;
  }

  /** A light `bright` (0 … 1) at (x, y, z), its shine reaching `sizeMm`. */
  add(x: number, y: number, z: number, sizeMm: number, bright: number): void {
    if (this.#count >= this.#capacity || bright <= 0) return;
    this.#glow.setXYZW(this.#count, x, y, z, bright);
    this.#size.setX(this.#count, sizeMm);
    this.#count++;
  }

  flush(): void {
    this.#geometry.instanceCount = this.#count;
    this.mesh.visible = this.#count > 0;
    if (this.#count === 0) return;
    this.#glow.needsUpdate = true;
    this.#size.needsUpdate = true;
  }

  dispose(): void {
    this.#geometry.dispose();
    this.#material.dispose();
  }
}
