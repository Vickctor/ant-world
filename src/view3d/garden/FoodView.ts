import { FOOD_MODELS, FOOD_SINK_MM, FOOD_SUNK_MM } from '@application/foodModels';
import type { FoodInfo, FoodItemInfo } from '@application/SimulationPort';
import type { FoodKind } from '@domain/world/FoodItem';
import type { AssetHandle, AssetId, AssetLoader, PropData } from '../assets/AssetLoader';
import type { WaterMaterial } from '../gfx/materials/WaterMaterial';
import { tintedCopy } from '../gfx/realistic/NatureMaterial';
import { BufferGeometry, Color, Group, type Material, Mesh } from '../gfx/three';
import { bakePlacements, type DecorPlacement } from './GardenDecorView';

/** Kinds drawn in their own colour rather than their model's. */
const FRESH_COLORS: Partial<Record<FoodKind, Color>> = {
  resin: new Color(0.86, 0.52, 0.12),
  needles: new Color(0.55, 0.36, 0.2),
  violetSeed: new Color(0.78, 0.66, 0.46),
  earthworm: new Color(0.62, 0.32, 0.27),
  depot: new Color(0.6, 0.45, 0.26),
};

/** Kinds that are clear water, drawn by the garden's own material. */
const CLEAR_WATER: ReadonlySet<FoodKind> = new Set(['water', 'puddle']);

/** Spoiled food is drawn darker and browner: dried, rotting or mouldy. */
const SPOILED_TINT = new Color(0.52, 0.47, 0.4);
const WATER_LIFT_MM = 0.12;
/** Points sampled around a piece's footprint for the lowest ground under it. */
const FOOTPRINT_SAMPLES = 6;

interface Batch {
  readonly id: AssetId<'prop'>;
  readonly fresh: Mesh;
  readonly spoiled: Mesh;
  /** A darker copy of the asset's material; ours to dispose. */
  spoiledMaterial: Material | null;
  /** A recoloured copy for a kind with its own colour; ours to dispose. */
  freshMaterial: Material | null;
  handle: AssetHandle<'prop'>;
  readonly unsubscribe: () => void;
  /** What the two meshes show. */
  shown: Shown;
}

/** The fresh and the spoiled pieces of a kind, as they lie. */
interface Shown {
  readonly fresh: readonly DecorPlacement[];
  readonly spoiled: readonly DecorPlacement[];
}

const NOTHING: Shown = { fresh: [], spoiled: [] };

/**
 * The food lying in the garden (M1-05): every piece of one kind is baked into one mesh, fresh
 * and spoiled apart, so the food is at most two draw calls per kind. A mesh is baked again
 * only when a piece of its kind came, went or shrank, or when its model arrives.
 */
export class FoodView {
  readonly object = new Group();
  readonly #loader: AssetLoader;
  readonly #water: WaterMaterial | null;
  readonly #heightAt: (x: number, z: number) => number;
  readonly #batches = new Map<FoodKind, Batch>();
  #items: readonly FoodItemInfo[] = [];
  #version = -1;

  /** `water`: what the drops and the puddles are drawn with; the owner's. */
  constructor(
    loader: AssetLoader,
    heightAt: (x: number, z: number) => number,
    water: WaterMaterial | null = null,
  ) {
    this.#water = water;
    this.#loader = loader;
    this.#heightAt = heightAt;
    this.object.name = 'Food';
    for (const kind of Object.keys(FOOD_MODELS) as FoodKind[]) {
      const id: AssetId<'prop'> = FOOD_MODELS[kind];
      loader.retain(id);
      const fresh = foodMesh(`${id} fresh`);
      const spoiled = foodMesh(`${id} spoiled`);
      this.object.add(fresh, spoiled);
      const batch: Batch = {
        id,
        fresh,
        spoiled,
        spoiledMaterial: null,
        freshMaterial: null,
        handle: loader.get(id),
        unsubscribe: loader.onChange(id, (handle) => {
          batch.handle = handle;
          batch.shown = NOTHING;
          this.#build(kind, batch);
        }),
        shown: NOTHING,
      };
      this.#batches.set(kind, batch);
    }
  }

  /** Shows the garden's food; does nothing while its version stays the same. */
  sync(food: FoodInfo | null): void {
    const version = food?.version ?? -1;
    if (version === this.#version) return;
    this.#version = version;
    this.#items = food?.items ?? [];
    for (const [kind, batch] of this.#batches) this.#build(kind, batch);
  }

  /** Pieces drawn now. */
  get count(): number {
    return this.#items.length;
  }

  dispose(): void {
    for (const batch of this.#batches.values()) {
      batch.unsubscribe();
      batch.fresh.geometry.dispose();
      batch.spoiled.geometry.dispose();
      batch.spoiledMaterial?.dispose();
      batch.freshMaterial?.dispose();
      this.#loader.release(batch.id);
    }
    this.#batches.clear();
    this.object.clear();
  }

  #build(kind: FoodKind, batch: Batch): void {
    const data: PropData = batch.handle.data;
    const lod = data.lods[0];
    if (!lod) return;
    const next = this.#placed(kind, batch.id, Math.max(data.size[0], data.size[2]) / 2);
    const { shown } = batch;
    batch.shown = next;
    if (!samePlaces(shown.fresh, next.fresh)) {
      const clear = CLEAR_WATER.has(kind) ? this.#water : null;
      batch.fresh.castShadow = clear === null;
      place(batch.fresh, lod.geometry, next.fresh, clear ?? this.#freshMaterial(kind, batch));
      if (CLEAR_WATER.has(kind)) this.#lay(batch.fresh.geometry, next.fresh);
    }
    if (!samePlaces(shown.spoiled, next.spoiled)) {
      place(batch.spoiled, lod.geometry, next.spoiled, this.#spoiledMaterial(batch));
    }
  }

  /** Where the pieces of `kind` lie; its model reaches `reach` from its middle (mm). */
  #placed(kind: FoodKind, id: AssetId<'prop'>, reach: number): Shown {
    const sunk = FOOD_SUNK_MM[id] ?? 0;
    const fresh: DecorPlacement[] = [];
    const spoiled: DecorPlacement[] = [];
    for (const item of this.#items) {
      if (item.kind !== kind) continue;
      // What the ants took shows: the piece shrinks with its volume, down to a crumb.
      const scale = item.size;
      // A rotting fruit is drawn as spoiled food is: darker and browner (M5-02f).
      (item.spoiled || item.rotting ? spoiled : fresh).push({
        id,
        x: item.x,
        // Water is laid on the ground after it is baked (`#lay`); the rest lies down on it.
        y: CLEAR_WATER.has(kind)
          ? this.#heightAt(item.x, item.z) + WATER_LIFT_MM
          : this.#lowest(item.x, item.z, reach * scale * 0.6) - FOOD_SINK_MM - sunk * scale,
        z: item.z,
        yaw: item.yaw,
        widthMm: null,
        scale,
      });
    }
    return { fresh, spoiled };
  }

  /** A darker copy of the model's material. */
  #spoiledMaterial(batch: Batch): Material {
    const { material } = batch.handle.data;
    if (batch.spoiledMaterial?.name !== spoiledName(material)) {
      batch.spoiledMaterial?.dispose();
      batch.spoiledMaterial = tintedCopy(material, SPOILED_TINT);
      batch.spoiledMaterial.name = spoiledName(material);
    }
    return batch.spoiledMaterial;
  }

  /** The model's material, or a copy in the kind's own colour. */
  #freshMaterial(kind: FoodKind, batch: Batch): Material {
    const { material } = batch.handle.data;
    const own = FRESH_COLORS[kind];
    if (!own) return material;
    if (batch.freshMaterial?.name !== recolouredName(material)) {
      batch.freshMaterial?.dispose();
      batch.freshMaterial = tintedCopy(material, own);
      batch.freshMaterial.name = recolouredName(material);
    }
    return batch.freshMaterial;
  }

  /**
   * Lays water on the ground under it, vertex by vertex: rising ground hides none of it, so its
   * shore is where the ants drink (M8-19).
   */
  #lay(baked: BufferGeometry, placements: readonly DecorPlacement[]): void {
    const at = baked.getAttribute('position');
    if (!at) return;
    const each = at.count / placements.length;
    for (let v = 0; v < at.count; v++) {
      const piece = placements[Math.floor(v / each)];
      if (!piece) continue;
      const rise = this.#heightAt(at.getX(v), at.getZ(v)) - this.#heightAt(piece.x, piece.z);
      at.setY(v, at.getY(v) + rise);
    }
  }

  #lowest(x: number, z: number, radius: number): number {
    let low = this.#heightAt(x, z);
    for (let i = 0; i < FOOTPRINT_SAMPLES; i++) {
      const angle = (i / FOOTPRINT_SAMPLES) * Math.PI * 2;
      low = Math.min(
        low,
        this.#heightAt(x + Math.cos(angle) * radius, z + Math.sin(angle) * radius),
      );
    }
    return low;
  }
}

/** Whether two lists of pieces of one kind look the same. */
function samePlaces(a: readonly DecorPlacement[], b: readonly DecorPlacement[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((one, k) => {
    const other = b[k];
    return (
      other !== undefined &&
      one.x === other.x &&
      one.y === other.y &&
      one.z === other.z &&
      one.yaw === other.yaw &&
      one.scale === other.scale
    );
  });
}

function foodMesh(name: string): Mesh {
  const mesh = new Mesh(new BufferGeometry());
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.visible = false;
  return mesh;
}

function place(
  mesh: Mesh,
  source: BufferGeometry,
  placements: readonly DecorPlacement[],
  material: Material,
): void {
  mesh.geometry.dispose();
  mesh.visible = placements.length > 0;
  // Our own size: placements keep the model's size, times the piece's scale.
  mesh.geometry = mesh.visible ? bakePlacements(source, placements, 1) : new BufferGeometry();
  mesh.material = material;
}

function recolouredName(material: Material): string {
  return `${material.name} recoloured`;
}

function spoiledName(material: Material): string {
  return `${material.name} spoiled`;
}
