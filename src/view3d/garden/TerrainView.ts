import type { GroundVeil } from '../gfx/GardenVeil';
import {
  type GroundDetail,
  GroundMaterial,
  type GroundWetArea,
} from '../gfx/materials/GroundMaterial';
import type { ScanMaps } from '../gfx/realistic/ScanMaps';
import type { SeasonLook } from '../gfx/SeasonLook';

export type { GroundWetArea };

import { BufferAttribute, BufferGeometry, Group, Mesh } from '../gfx/three';
import { tilesOf } from '../gfx/tiles';

/** The patch's and the skirt's tiles (mm): the camera draws only the ones it sees. */
const PATCH_TILE_MM = 400;
const SKIRT_TILE_MM = 10_000;
/**
 * Drawn after everything else that is solid: most of the ground lies under plants and stones, and
 * what they hide costs nothing then.
 */
const LAST = 10;

/** An indexed, vertex-coloured mesh: the garden patch or its surrounding skirt. */
export interface TerrainMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** RGBA bytes per vertex: ground colour, ambient occlusion in alpha. */
  readonly colors: Uint8Array;
  readonly indices: Uint32Array;
}

/** The scanned soils the ground is drawn with (MR-02), and how closely the patch is. */
export interface TerrainSurface {
  readonly soil: ScanMaps;
  readonly forest: ScanMaps;
  readonly patch: GroundDetail;
}

/**
 * The ground of the garden (docs/ASSETS.md, "Kert, talaj, fények"): the detailed patch and a
 * coarse skirt around it that fades into the mist. Its colour is
 * the vertices', its detail the scanned soils' (MR-02), darker where it is wet (M1-09); it receives shadows and casts none.
 */
export class TerrainView {
  readonly object = new Group();
  readonly #materials: readonly GroundMaterial[];
  /** The patch, and the tiles of both, which share their vertices. */
  #patch: BufferGeometry | null = null;
  readonly #geometries: BufferGeometry[] = [];
  #moistureVersion = -1;

  constructor(
    patch: TerrainMesh,
    skirt: TerrainMesh,
    wet: GroundWetArea,
    veil: GroundVeil | null = null,
    look: SeasonLook | null = null,
    skirtVeil: GroundVeil | null = null,
    surface: TerrainSurface | null = null,
  ) {
    this.object.name = 'Terrain';
    const near = new GroundMaterial(
      wet,
      veil,
      look,
      surface && { ...surface, detail: surface.patch },
    );
    // The 20 m forest has its own veil (M7-02c3); only an ant's eye comes close to it (M9-04).
    const outer = surface && {
      ...surface,
      detail: surface.patch === 'near' ? ('beyond' as const) : ('far' as const),
    };
    const far = new GroundMaterial(wet, skirtVeil ?? veil, look, outer);
    this.#materials = [near, far];
    this.#patch = this.#add(patch, 'TerrainPatch', near, PATCH_TILE_MM);
    this.#add(skirt, 'TerrainSkirt', far, SKIRT_TILE_MM);
  }

  get triangleCount(): number {
    let triangles = 0;
    for (const geometry of this.#geometries) {
      triangles += (geometry.index?.count ?? 0) / 3;
    }
    return triangles;
  }

  /**
   * The patch's new shape (M3-01b: the mound grew): the mesh it was built from was written
   * again from vertex `from` up to (not including) `to`; only those go to the GPU (M7-02).
   */
  updatePatch(from: number, to: number): void {
    const geometry = this.#patch;
    if (!geometry || to <= from) return;
    for (const [name, size] of [
      ['position', 3],
      ['normal', 3],
      ['color', 4],
    ] as const) {
      const attribute = geometry.getAttribute(name) as BufferAttribute;
      attribute.addUpdateRange(from * size, (to - from) * size);
      attribute.needsUpdate = true;
    }
  }

  /** The ground's moisture (a cached port answer): uploaded when its version changed. */
  setMoisture(values: Float32Array, version: number): void {
    if (version === this.#moistureVersion) return;
    this.#moistureVersion = version;
    for (const material of this.#materials) material.setMoisture(values);
  }

  dispose(): void {
    for (const geometry of this.#geometries) {
      geometry.dispose();
    }
    for (const material of this.#materials) material.dispose();
  }

  #add(data: TerrainMesh, name: string, material: GroundMaterial, tileMm: number): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(data.positions, 3));
    geometry.setAttribute('normal', new BufferAttribute(data.normals, 3));
    geometry.setAttribute('color', new BufferAttribute(data.colors, 4, true));
    geometry.setIndex(new BufferAttribute(data.indices, 1));
    for (const tile of tilesOf(geometry, tileMm)) {
      this.#geometries.push(tile);
      const mesh = new Mesh(tile, material);
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      mesh.name = name;
      mesh.renderOrder = LAST;
      this.object.add(mesh);
    }
    return geometry;
  }
}
