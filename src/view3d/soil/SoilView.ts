import { SoilMaterial } from '../gfx/materials/SoilMaterial';
import { BufferAttribute, BufferGeometry, Group, Mesh } from '../gfx/three';

/** One meshed soil chunk, as the meshing worker will deliver it (M0-06). */
export interface SoilChunkMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** RGBA bytes per vertex: soil type base colour, ambient occlusion in alpha. */
  readonly colors: Uint8Array;
  readonly indices: Uint32Array;
}

/**
 * The soil: one mesh per chunk, so a dug voxel re-uploads only its chunk. Chunks receive
 * shadows but cast none (the light comes from the viewer's side).
 */
export class SoilView {
  readonly object = new Group();
  readonly #material = new SoilMaterial();
  readonly #chunks = new Map<number, Mesh>();

  constructor() {
    this.object.name = 'Soil';
  }

  get chunkCount(): number {
    return this.#chunks.size;
  }

  get triangleCount(): number {
    let triangles = 0;
    for (const chunk of this.#chunks.values()) {
      triangles += (chunk.geometry.index?.count ?? 0) / 3;
    }
    return triangles;
  }

  /** Adds or replaces the chunk with this key. */
  setChunk(key: number, data: SoilChunkMesh): void {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(data.positions, 3));
    geometry.setAttribute('normal', new BufferAttribute(data.normals, 3));
    geometry.setAttribute('color', new BufferAttribute(data.colors, 4, true));
    geometry.setIndex(new BufferAttribute(data.indices, 1));
    geometry.computeBoundingSphere();

    const existing = this.#chunks.get(key);
    if (existing) {
      existing.geometry.dispose();
      existing.geometry = geometry;
      return;
    }
    const mesh = new Mesh(geometry, this.#material);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.name = `SoilChunk${key}`;
    this.#chunks.set(key, mesh);
    this.object.add(mesh);
  }

  dispose(): void {
    for (const chunk of this.#chunks.values()) {
      chunk.geometry.dispose();
    }
    this.#chunks.clear();
    this.#material.dispose();
  }
}
