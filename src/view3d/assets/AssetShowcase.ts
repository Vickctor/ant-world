import { Group, Mesh } from '../gfx/three';
import type { AssetHandle, AssetId, AssetLoader, AssetStatus, PropData } from './AssetLoader';

/** One place on the showcase: an asset, shown at the selected or at a fixed level of detail. */
export interface ShowcaseSlot {
  readonly id: AssetId<'prop'>;
  /** null: follows `setLod`; a number pins the level (the single-asset view shows all three). */
  readonly fixedLod: number | null;
}

export interface ShowcaseSlotState {
  readonly id: AssetId<'prop' | 'creature'>;
  readonly lod: number;
  readonly status: AssetStatus;
  readonly triangles: number;
  readonly size: readonly [number, number, number];
}

const GAP_MM = 2.5;

interface Placed {
  readonly slot: ShowcaseSlot;
  readonly mesh: Mesh;
  handle: AssetHandle<'prop'>;
  readonly unsubscribe: () => void;
}

/**
 * The asset viewer's row of props on the ground (`/?viewer=props`). Each slot shows its asset's
 * current handle and swaps to the real model when the loader announces it, so a missing or
 * failed asset shows its placeholder. Can also show every placeholder, for comparing sizes.
 */
export class AssetShowcase {
  readonly object = new Group();
  readonly #loader: AssetLoader;
  readonly #placeholderOf: (id: AssetId<'prop'>) => PropData;
  readonly #placed: Placed[] = [];
  #lod = 0;
  #showPlaceholders = false;

  constructor(
    loader: AssetLoader,
    slots: readonly ShowcaseSlot[],
    placeholderOf: (id: AssetId<'prop'>) => PropData,
  ) {
    this.#loader = loader;
    this.#placeholderOf = placeholderOf;
    this.object.name = 'AssetShowcase';
    for (const slot of slots) {
      loader.retain(slot.id);
      const handle = loader.get(slot.id);
      const mesh = new Mesh();
      mesh.name = slot.id;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const placed: Placed = {
        slot,
        mesh,
        handle,
        unsubscribe: loader.onChange(slot.id, (next) => {
          placed.handle = next;
          this.#apply(placed);
          this.#layout();
        }),
      };
      this.#placed.push(placed);
      this.object.add(mesh);
      this.#apply(placed);
    }
    this.#layout();
  }

  /** Width of the row (mm): the camera frames it. */
  get width(): number {
    let width = 0;
    for (const placed of this.#placed) width += this.#data(placed).size[0] + GAP_MM;
    return Math.max(0, width - GAP_MM);
  }

  /** Where slot `index` stands on the ground (x, z in mm), for the camera to look at. */
  slotCenter(index: number): readonly [number, number] {
    const mesh = this.#placed[index]?.mesh;
    const box = mesh?.geometry.boundingBox;
    if (!mesh || !box) return [0, 0];
    return [
      mesh.position.x + (box.min.x + box.max.x) / 2,
      mesh.position.z + (box.min.z + box.max.z) / 2,
    ];
  }

  setLod(level: number): void {
    this.#lod = level;
    for (const placed of this.#placed) this.#apply(placed);
  }

  setShowPlaceholders(show: boolean): void {
    this.#showPlaceholders = show;
    for (const placed of this.#placed) this.#apply(placed);
    this.#layout();
  }

  states(): ShowcaseSlotState[] {
    return this.#placed.map((placed) => {
      const data = this.#data(placed);
      const lod = this.#lodOf(placed, data);
      return {
        id: placed.slot.id,
        lod,
        status: placed.handle.status,
        triangles: data.lods[lod]?.triangles ?? 0,
        size: data.size,
      };
    });
  }

  dispose(): void {
    for (const placed of this.#placed) {
      placed.unsubscribe();
      this.#loader.release(placed.slot.id);
    }
    this.#placed.length = 0;
    this.object.clear();
  }

  #data(placed: Placed): PropData {
    return this.#showPlaceholders ? this.#placeholderOf(placed.slot.id) : placed.handle.data;
  }

  #lodOf(placed: Placed, data: PropData): number {
    const wanted = placed.slot.fixedLod ?? this.#lod;
    return Math.min(Math.max(0, wanted), data.lods.length - 1);
  }

  #apply(placed: Placed): void {
    const data = this.#data(placed);
    const lod = data.lods[this.#lodOf(placed, data)];
    if (lod) {
      placed.mesh.geometry = lod.geometry;
    }
    placed.mesh.material = data.material;
  }

  /** Lines the slots up along x, centred on the origin, each resting on the ground. */
  #layout(): void {
    let x = -this.width / 2;
    for (const placed of this.#placed) {
      const width = this.#data(placed).size[0];
      const geometry = placed.mesh.geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      const box = geometry.boundingBox;
      const middleX = box ? (box.min.x + box.max.x) / 2 : 0;
      const middleZ = box ? (box.min.z + box.max.z) / 2 : 0;
      placed.mesh.position.set(x + width / 2 - middleX, 0, -middleZ);
      x += width + GAP_MM;
    }
  }
}
