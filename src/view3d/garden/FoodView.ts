import { FOOD_MODELS, FOOD_SINK_MM, FOOD_SUNK_MM } from '@application/foodModels';
import type { FoodInfo, FoodItemInfo } from '@application/SimulationPort';
import type { RenderSnapshot } from '@domain/sim/RenderSnapshot';
import type { FoodKind } from '@domain/world/FoodItem';
import type { AssetHandle, AssetId, AssetLoader, PropData } from '../assets/AssetLoader';
import type { WaterMaterial } from '../gfx/materials/WaterMaterial';
import { tintedCopy } from '../gfx/realistic/NatureMaterial';
import { BufferGeometry, Color, Group, type Material, Mesh } from '../gfx/three';
import { FoodStir, MAX_STIRRED, type Stirred } from './FoodStir';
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
 * only when a piece of its kind came, went or shrank, or when its model arrives. The few pieces
 * the ants tear at near the camera move (M8-26, `FoodStir`): they have meshes of their own.
 */
export class FoodView {
  readonly object = new Group();
  readonly #loader: AssetLoader;
  readonly #water: WaterMaterial | null;
  readonly #heightAt: (x: number, z: number) => number;
  readonly #batches = new Map<FoodKind, Batch>();
  #items: readonly FoodItemInfo[] = [];
  #version = -1;
  readonly #stir = new FoodStir();
  /** The moving pieces' meshes, in the order of `#stir.stirred`; they borrow the models'. */
  readonly #loose = Array.from({ length: MAX_STIRRED }, (_, k) => foodMesh(`loose food ${k}`));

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
    this.object.add(...this.#loose);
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
          this.#showLoose();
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
    this.#stir.setPieces(
      this.#items
        .filter(({ kind }) => !CLEAR_WATER.has(kind))
        .map((item) => ({ id: item.id, x: item.x, z: item.z, reachMm: this.#reach(item) })),
    );
    this.#rebuild();
  }

  /**
   * Per frame: moves what the ants tear at, and an insect just killed (M8-26). `calm`: the
   * player's setting, nothing moves.
   */
  update(
    dt: number,
    ants: RenderSnapshot,
    prey: RenderSnapshot | null,
    eye: { readonly x: number; readonly y: number; readonly z: number },
    calm: boolean,
  ): void {
    const changed = calm ? this.#stir.still() : this.#stir.update(dt, ants, prey, eye);
    if (changed) this.#rebuild();
    const { stirred } = this.#stir;
    for (let k = 0; k < stirred.length; k++) {
      const mesh = this.#loose[k];
      const one = stirred[k];
      if (mesh?.visible && one) shift(mesh, one);
    }
  }

  #rebuild(): void {
    for (const [kind, batch] of this.#batches) this.#build(kind, batch);
    this.#showLoose();
  }

  /** Gives each moving piece a mesh of its own, where it lies. */
  #showLoose(): void {
    const { stirred } = this.#stir;
    for (const [k, mesh] of this.#loose.entries()) {
      const item = this.#items.find(({ id }) => id === stirred[k]?.id);
      const batch = item && this.#batches.get(item.kind);
      const lod = batch?.handle.data.lods[0];
      mesh.visible = lod !== undefined;
      if (!item || !batch || !lod) continue;
      const dull = item.spoiled || item.rotting;
      mesh.geometry = lod.geometry;
      mesh.material = dull ? this.#spoiledMaterial(batch) : this.#freshMaterial(item.kind, batch);
      mesh.userData.rest = this.#placement(item, batch.id);
      mesh.scale.setScalar(item.size);
    }
  }

  /** How far a piece reaches from its middle, as drawn (mm). */
  #reach({ kind, size }: FoodItemInfo): number {
    const model = this.#batches.get(kind)?.handle.data.size;
    return (Math.max(model?.[0] ?? 0, model?.[2] ?? 0) / 2) * size;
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
    for (const mesh of this.#loose) mesh.geometry = NO_SHAPE;
    this.#batches.clear();
    this.object.clear();
  }

  #build(kind: FoodKind, batch: Batch): void {
    const data: PropData = batch.handle.data;
    const lod = data.lods[0];
    if (!lod) return;
    const next = this.#placed(kind, batch.id);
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

  /** Where the pieces of `kind` lie, but for the moving ones. */
  #placed(kind: FoodKind, id: AssetId<'prop'>): Shown {
    const fresh: DecorPlacement[] = [];
    const spoiled: DecorPlacement[] = [];
    for (const item of this.#items) {
      if (item.kind !== kind || this.#stir.has(item.id)) continue;
      // A rotting fruit is drawn as spoiled food is: darker and browner (M5-02f).
      (item.spoiled || item.rotting ? spoiled : fresh).push(this.#placement(item, id));
    }
    return { fresh, spoiled };
  }

  #placement(item: FoodItemInfo, id: AssetId<'prop'>): DecorPlacement {
    const { x, z, yaw } = item;
    // What the ants took shows: the piece shrinks with its volume, down to a crumb.
    const scale = item.size;
    const sunk = (FOOD_SUNK_MM[id] ?? 0) * scale;
    // Water is laid on the ground after it is baked (`#lay`); the rest lies down on it.
    const y = CLEAR_WATER.has(item.kind)
      ? this.#heightAt(x, z) + WATER_LIFT_MM
      : this.#lowest(x, z, this.#reach(item) * 0.6) - FOOD_SINK_MM - sunk;
    return { id, x, y, z, yaw, widthMm: null, scale };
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

/** What a mesh of our own holds while it shows nothing. */
const NO_SHAPE = new BufferGeometry();

/** Puts a moving piece's mesh off its place by `one`. */
function shift(mesh: Mesh, one: Stirred): void {
  const { x, y, z, yaw } = mesh.userData.rest as DecorPlacement;
  mesh.position.set(x + one.dx, y + one.dy, z + one.dz);
  // Tipped about the garden's axes after its own turn.
  mesh.rotation.set(one.tipX, yaw + one.yaw, one.tipZ, 'XZY');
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
