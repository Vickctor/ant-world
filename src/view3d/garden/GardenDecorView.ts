import type { AssetHandle, AssetId, AssetLoader, PropData } from '../assets/AssetLoader';
import { bakeCopies, COPY_FLOATS } from '../assets/bakeCopies';
import type { GrassParting } from '../gfx/GrassParting';
import type { SeasonLook } from '../gfx/SeasonLook';
import { type BufferGeometry, Group, Mesh } from '../gfx/three';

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
  readonly #parting: GrassParting | null;

  /** `look`: the stones, plants and leaves in the season's colours, frost and snow (M4-01b). */
  constructor(
    loader: AssetLoader,
    placements: readonly DecorPlacement[],
    look: SeasonLook | null = null,
    parting: GrassParting | null = null,
  ) {
    this.#loader = loader;
    this.#look = look;
    this.#parting = parting;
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
    batch.mesh.material = this.#look
      ? this.#look.dress(data.material, this.#parting)
      : data.material;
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
  const copies = new Float64Array(placements.length * COPY_FLOATS);
  placements.forEach(({ x, y, z, yaw, widthMm, scale }, k) => {
    const size = (widthMm === null ? 1 : widthMm / sourceWidthMm) * scale;
    copies.set([x, y, z, yaw, size], k * COPY_FLOATS);
  });
  return bakeCopies(source, copies, placements.length);
}
