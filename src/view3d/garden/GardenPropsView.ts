import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Mesh,
  MeshStandardNodeMaterial,
} from '../gfx/three';

/** Non-indexed triangles with flat (per-face) normals and RGB vertex colours. */
export interface PropMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** RGB bytes per vertex. */
  readonly colors: Uint8Array;
}

/**
 * The garden's static props in one draw call: stones, fallen leaves and plants merged into a
 * single low-poly mesh with vertex colours (docs/ASSETS.md). Leaves are thin, so both sides
 * are drawn. Casts and receives shadows.
 */
export class GardenPropsView {
  readonly object: Mesh;
  readonly #geometry = new BufferGeometry();
  readonly #material = new MeshStandardNodeMaterial({
    vertexColors: true,
    side: DoubleSide,
    roughness: 0.85,
    metalness: 0,
  });

  constructor(data: PropMesh) {
    this.#geometry.setAttribute('position', new BufferAttribute(data.positions, 3));
    this.#geometry.setAttribute('normal', new BufferAttribute(data.normals, 3));
    this.#geometry.setAttribute('color', new BufferAttribute(data.colors, 3, true));
    this.#geometry.computeBoundingSphere();
    this.object = new Mesh(this.#geometry, this.#material);
    this.object.castShadow = true;
    this.object.receiveShadow = true;
    this.object.name = 'GardenProps';
  }

  get triangleCount(): number {
    return this.#geometry.getAttribute('position').count / 3;
  }

  dispose(): void {
    this.#geometry.dispose();
    this.#material.dispose();
  }
}
