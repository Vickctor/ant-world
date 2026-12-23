import type { GrassMaterial } from '../gfx/materials/GrassMaterial';
import {
  BufferAttribute,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
} from '../gfx/three';
import type { GrassTuftMesh } from './grassTuft';

/** Floats per tuft: x, y, z (mm), rotation; height scale, width scale, dryness, wind phase. */
export const GRASS_FLOATS_PER_TUFT = 8;

/** The tufts of one shape in one draw call: packed on the CPU, then shown. */
export class TuftBatch {
  readonly object: Mesh;
  readonly #geometry = new InstancedBufferGeometry();
  readonly #buffer: InstancedInterleavedBuffer;
  readonly #instances: Float32Array;
  readonly #trianglesPerTuft: number;
  #count = 0;

  constructor(tuft: GrassTuftMesh, capacity: number, material: GrassMaterial) {
    this.#trianglesPerTuft = tuft.positions.length / 9;
    this.#instances = new Float32Array(capacity * GRASS_FLOATS_PER_TUFT);
    this.#buffer = new InstancedInterleavedBuffer(this.#instances, GRASS_FLOATS_PER_TUFT, 1);
    const geometry = this.#geometry;
    geometry.setAttribute('position', new BufferAttribute(tuft.positions, 3));
    geometry.setAttribute('normal', new BufferAttribute(tuft.normals, 3));
    geometry.setAttribute('bladeT', new BufferAttribute(tuft.bladeT, 1));
    geometry.setAttribute('bladeU', new BufferAttribute(tuft.bladeU, 1));
    geometry.setAttribute('iTuftA', new InterleavedBufferAttribute(this.#buffer, 4, 0));
    geometry.setAttribute('iTuftB', new InterleavedBufferAttribute(this.#buffer, 4, 4));
    geometry.instanceCount = 0;
    this.object = new Mesh(geometry, material);
    this.object.frustumCulled = false;
    this.object.castShadow = false;
    this.object.receiveShadow = true;
    this.object.visible = false;
  }

  /** Tufts packed since `begin`. */
  get count(): number {
    return this.#count;
  }

  get triangleCount(): number {
    return this.#count * this.#trianglesPerTuft;
  }

  begin(): void {
    this.#count = 0;
  }

  /** Copies the tuft at `from` of `source`, at its drawn size. */
  pack(source: Float32Array, from: number, height: number, widthBoost: number): void {
    const out = this.#instances;
    const to = this.#count * GRASS_FLOATS_PER_TUFT;
    out[to] = source[from] ?? 0;
    out[to + 1] = source[from + 1] ?? 0;
    out[to + 2] = source[from + 2] ?? 0;
    out[to + 3] = source[from + 3] ?? 0;
    out[to + 4] = height;
    out[to + 5] = (source[from + 5] ?? 1) * widthBoost;
    out[to + 6] = source[from + 6] ?? 0;
    out[to + 7] = source[from + 7] ?? 0;
    this.#count++;
  }

  /** Only the packed tufts go to the GPU, and only when they were packed anew (M7-02c3). */
  show(): void {
    this.object.visible = this.#count > 0;
    this.#geometry.instanceCount = this.#count;
    this.#buffer.clearUpdateRanges();
    this.#buffer.addUpdateRange(0, this.#count * GRASS_FLOATS_PER_TUFT);
    if (this.#count > 0) this.#buffer.needsUpdate = true;
  }

  dispose(): void {
    this.#geometry.dispose();
  }
}
