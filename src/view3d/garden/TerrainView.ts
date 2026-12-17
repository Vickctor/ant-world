import type { GardenVeil } from '../gfx/GardenVeil';
import { GroundMaterial, type GroundWetArea } from '../gfx/materials/GroundMaterial';
import type { SeasonLook } from '../gfx/SeasonLook';

export type { GroundWetArea };

import { BufferAttribute, BufferGeometry, Group, Mesh } from '../gfx/three';

/** An indexed, vertex-coloured mesh: the garden patch or its surrounding skirt. */
export interface TerrainMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** RGBA bytes per vertex: ground colour, ambient occlusion in alpha. */
  readonly colors: Uint8Array;
  readonly indices: Uint32Array;
}

/**
 * The ground of the garden (docs/ASSETS.md, "Kert, talaj, fények"): the detailed patch and a
 * coarse skirt around it that fades into the backdrop. Same material as the nest soil (vertex
 * colour × tileable grain), darker where it is wet (M1-09); it receives shadows and casts none.
 */
export class TerrainView {
  readonly object = new Group();
  readonly #material: GroundMaterial;
  readonly #geometries: BufferGeometry[] = [];
  #moistureVersion = -1;

  constructor(
    patch: TerrainMesh,
    skirt: TerrainMesh,
    wet: GroundWetArea,
    veil: GardenVeil | null = null,
    look: SeasonLook | null = null,
  ) {
    this.object.name = 'Terrain';
    this.#material = new GroundMaterial(wet, veil, look);
    this.#add(patch, 'TerrainPatch');
    this.#add(skirt, 'TerrainSkirt');
  }

  get triangleCount(): number {
    let triangles = 0;
    for (const geometry of this.#geometries) {
      triangles += (geometry.index?.count ?? 0) / 3;
    }
    return triangles;
  }

  /**
   * The patch's new shape (M3-01b: the mound grew): heights, normals and colours of the same
   * grid, copied into the drawn mesh.
   */
  updatePatch(patch: TerrainMesh): void {
    const geometry = this.#geometries[0];
    if (!geometry) return;
    for (const [name, values] of [
      ['position', patch.positions],
      ['normal', patch.normals],
      ['color', patch.colors],
    ] as const) {
      const attribute = geometry.getAttribute(name) as BufferAttribute;
      (attribute.array as Float32Array | Uint8Array).set(values);
      attribute.needsUpdate = true;
    }
    geometry.computeBoundingSphere();
  }

  /** The ground's moisture (a cached port answer): uploaded when its version changed. */
  setMoisture(values: Float32Array, version: number): void {
    if (version === this.#moistureVersion) return;
    this.#moistureVersion = version;
    this.#material.setMoisture(values);
  }

  dispose(): void {
    for (const geometry of this.#geometries) {
      geometry.dispose();
    }
    this.#material.dispose();
  }

  #add(data: TerrainMesh, name: string): void {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(data.positions, 3));
    geometry.setAttribute('normal', new BufferAttribute(data.normals, 3));
    geometry.setAttribute('color', new BufferAttribute(data.colors, 4, true));
    geometry.setIndex(new BufferAttribute(data.indices, 1));
    geometry.computeBoundingSphere();
    this.#geometries.push(geometry);

    const mesh = new Mesh(geometry, this.#material);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.name = name;
    this.object.add(mesh);
  }
}
