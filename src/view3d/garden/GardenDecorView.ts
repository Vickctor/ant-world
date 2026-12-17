import type { AssetHandle, AssetId, AssetLoader, PropData } from '../assets/AssetLoader';
import type { SeasonLook } from '../gfx/SeasonLook';
import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  Uint32BufferAttribute,
} from '../gfx/three';

/** One prop placed on the ground (mm, radians); `y` is the ground height under it. */
export interface DecorPlacement {
  readonly id: AssetId<'prop'>;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  /** The footprint's longer side (mm) the model is scaled to, or null for its own size. */
  readonly widthMm: number | null;
  /** On top of `widthMm`, or of the model's own size. */
  readonly scale: number;
}

interface Batch {
  readonly id: AssetId<'prop'>;
  readonly placements: readonly DecorPlacement[];
  readonly mesh: Mesh;
  readonly unsubscribe: () => void;
}

/**
 * The garden's still props (docs/ASSETS.md "Növények, kövek, levelek"): stones, fallen leaves
 * and plants from the blueprint. Every copy of one asset is baked into one mesh, so the whole
 * garden decor is a draw call per asset. A batch is rebuilt when its asset arrives or changes;
 * until then it shows the placeholder.
 */
export class GardenDecorView {
  readonly object = new Group();
  readonly #loader: AssetLoader;
  readonly #batches: Batch[] = [];
  readonly #look: SeasonLook | null;

  /** `look`: the stones, plants and leaves in the season's colours, frost and snow (M4-01b). */
  constructor(
    loader: AssetLoader,
    placements: readonly DecorPlacement[],
    look: SeasonLook | null = null,
  ) {
    this.#loader = loader;
    this.#look = look;
    this.object.name = 'GardenDecor';
    const byId = new Map<AssetId<'prop'>, DecorPlacement[]>();
    for (const placement of placements) {
      const list = byId.get(placement.id) ?? [];
      list.push(placement);
      byId.set(placement.id, list);
    }
    for (const [id, list] of byId) {
      loader.retain(id);
      const mesh = new Mesh();
      mesh.name = id;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.object.add(mesh);
      const batch: Batch = {
        id,
        placements: list,
        mesh,
        unsubscribe: loader.onChange(id, (handle) => this.#build(batch, handle)),
      };
      this.#batches.push(batch);
      this.#build(batch, loader.get(id));
    }
  }

  get triangleCount(): number {
    let triangles = 0;
    for (const batch of this.#batches) {
      const index = batch.mesh.geometry.getIndex();
      triangles += index ? index.count / 3 : 0;
    }
    return triangles;
  }

  dispose(): void {
    for (const batch of this.#batches) {
      batch.unsubscribe();
      batch.mesh.geometry.dispose();
      this.#loader.release(batch.id);
    }
    this.#batches.length = 0;
  }

  #build(batch: Batch, handle: AssetHandle<'prop'>): void {
    const data: PropData = handle.data;
    const lod = data.lods[0];
    if (!lod) {
      return;
    }
    batch.mesh.geometry.dispose();
    const width = Math.max(data.size[0], data.size[2], 1e-3);
    batch.mesh.geometry = bakePlacements(lod.geometry, batch.placements, width);
    batch.mesh.material = this.#look ? this.#look.dress(data.material) : data.material;
  }
}

/**
 * Copies `source` (an indexed prop geometry in its own space, `sourceWidthMm` across its
 * footprint) to every placement, turned about y, scaled evenly and moved onto the ground,
 * into one indexed geometry.
 */
export function bakePlacements(
  source: BufferGeometry,
  placements: readonly DecorPlacement[],
  sourceWidthMm: number,
): BufferGeometry {
  const position = source.getAttribute('position');
  const normal = source.getAttribute('normal');
  const uv = source.getAttribute('uv');
  const index = source.getIndex();
  const vertices = position.count;
  const indices = index ? index.count : vertices;
  const outPosition = new Float32Array(vertices * placements.length * 3);
  const outNormal = new Float32Array(vertices * placements.length * 3);
  const outUv = uv ? new Float32Array(vertices * placements.length * 2) : null;
  const outIndex = new Uint32Array(indices * placements.length);

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
  placements.forEach((p, k) => {
    const cos = Math.cos(p.yaw);
    const sin = Math.sin(p.yaw);
    const scale = (p.widthMm === null ? 1 : p.widthMm / sourceWidthMm) * p.scale;
    const base = k * vertices;
    for (let v = 0; v < vertices; v++) {
      const x = position.getX(v) * scale;
      const y = position.getY(v) * scale;
      const z = position.getZ(v) * scale;
      const o = (base + v) * 3;
      // Turning by yaw about +y: x' = x cos + z sin, z' = −x sin + z cos.
      outPosition[o] = p.x + x * cos + z * sin;
      outPosition[o + 1] = p.y + y;
      outPosition[o + 2] = p.z - x * sin + z * cos;
      const nx = normal ? normal.getX(v) : 0;
      const nz = normal ? normal.getZ(v) : 0;
      outNormal[o] = nx * cos + nz * sin;
      outNormal[o + 1] = normal ? normal.getY(v) : 1;
      outNormal[o + 2] = -nx * sin + nz * cos;
      if (uv && outUv) {
        outUv[(base + v) * 2] = uv.getX(v);
        outUv[(base + v) * 2 + 1] = uv.getY(v);
      }
    }
    for (let i = 0; i < indices; i++) {
      outIndex[k * indices + i] = base + (index ? index.getX(i) : i);
    }
  });

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(outPosition, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(outNormal, 3));
  if (outUv) {
    geometry.setAttribute('uv', new Float32BufferAttribute(outUv, 2));
  }
  geometry.setIndex(new Uint32BufferAttribute(outIndex, 1));
  geometry.computeBoundingSphere();
  return geometry;
}
