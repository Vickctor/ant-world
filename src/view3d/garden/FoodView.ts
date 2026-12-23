import type { FoodInfo, FoodItemInfo } from '@application/SimulationPort';
import type { FoodKind } from '@domain/world/FoodItem';
import type { AssetHandle, AssetId, AssetLoader, PropData } from '../assets/AssetLoader';
import type { WaterMaterial } from '../gfx/materials/WaterMaterial';
import { tintedCopy } from '../gfx/realistic/NatureMaterial';
import { BufferGeometry, Color, Group, type Material, Mesh } from '../gfx/three';
import { bakePlacements, type DecorPlacement } from './GardenDecorView';

/** Food kinds → models (docs/ASSETS.md "Élelem"). */
export const FOOD_MODELS = {
  honeydew: 'honeydew_drop',
  insect: 'dead_insect',
  seeds: 'seeds',
  biscuit: 'biscuit_crumb',
  apple: 'apple_slice',
  // A rain drop (M1-09): the honeydew drop's shape, in clear water's colour.
  water: 'honeydew_drop',
  // The insects a squad killed (MS-09).
  preyBeetle: 'dead_beetle',
  preyNymph: 'dead_nymph',
  preyLarva: 'dead_larva',
  preyCaterpillar: 'dead_caterpillar',
  preySpider: 'dead_spider',
  // A small puddle rain leaves (M5-02d): a flat pool, in clear water's colour.
  puddle: 'puddle',
  // The forest's fallen fruit (M5-02f).
  strawberry: 'strawberry',
  raspberry: 'raspberry',
  blackberry: 'blackberry',
  bilberry: 'bilberry',
  sloe: 'sloe',
  wildApple: 'wild_apple',
  wildPear: 'wild_pear',
  acorn: 'acorn',
  hazelnut: 'hazelnut',
  // The rare materials (M5-05a), on existing shapes in their own colours: a bead of resin as a
  // drop, needles and a violet's seeds as seeds.
  resin: 'honeydew_drop',
  needles: 'seeds',
  violetSeed: 'seeds',
  // The rare prey and the chitin they leave (M5-05b).
  preyCarabus: 'dead_carabus',
  preyGrub: 'dead_grub',
  preyElater: 'dead_elater',
  chitin: 'chitin',
  // Spring's feast (M5-03b).
  bigCaterpillar: 'dead_caterpillar',
  // The rotting log's small grubs (M7-07).
  woodGrubs: 'dead_grub',
  // A bead of nectar, and an earthworm on the caterpillar's shape in its own colour (M7-08).
  nectar: 'honeydew_drop',
  earthworm: 'dead_caterpillar',
} as const satisfies Record<FoodKind, AssetId<'prop'>>;

/** Kinds drawn in their own colour rather than their model's. */
const FRESH_COLORS: Partial<Record<FoodKind, Color>> = {
  resin: new Color(0.86, 0.52, 0.12),
  needles: new Color(0.55, 0.36, 0.2),
  violetSeed: new Color(0.78, 0.66, 0.46),
  earthworm: new Color(0.62, 0.32, 0.27),
};

/** Kinds that are clear water, drawn by the garden's own material. */
const CLEAR_WATER: ReadonlySet<FoodKind> = new Set(['water', 'puddle']);

/** Spoiled food is drawn darker and browner: dried, rotting or mouldy. */
const SPOILED_TINT = new Color(0.52, 0.47, 0.4);
/** Food sinks this far into the ground, so a slope shows no gap under it. */
const SINK_MM = 0.15;
const WATER_LIFT_MM = 0.12;
/** The smallest a piece is drawn as it is eaten up: this share of its size. */
const MIN_LEFT_SIZE = 0.3;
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
}

/**
 * The food lying in the garden (M1-05): every piece of one kind is baked into one mesh, fresh
 * and spoiled apart, so the food is at most two draw calls per kind. The meshes are rebuilt
 * only when the garden's food changes (a few times an hour), or when a model arrives.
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
      const id = FOOD_MODELS[kind];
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
          this.#build(kind, batch);
        }),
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
    const reach = Math.max(data.size[0], data.size[2]) / 2;
    const fresh: DecorPlacement[] = [];
    const spoiled: DecorPlacement[] = [];
    for (const item of this.#items) {
      if (item.kind !== kind) continue;
      // What the ants took shows: the piece shrinks with its volume, down to a crumb.
      const scale = item.scale * Math.max(MIN_LEFT_SIZE, Math.cbrt(item.left));
      // A rotting fruit is drawn as spoiled food is: darker and browner (M5-02f).
      (item.spoiled || item.rotting ? spoiled : fresh).push({
        id: batch.id,
        x: item.x,
        // Water fills the ground's hollows up to its level; the rest lies down on it.
        y: CLEAR_WATER.has(kind)
          ? this.#heightAt(item.x, item.z) + WATER_LIFT_MM
          : this.#lowest(item.x, item.z, reach * scale * 0.6) - SINK_MM,
        z: item.z,
        yaw: item.yaw,
        widthMm: null,
        scale,
      });
    }
    if (!batch.spoiledMaterial || batch.spoiledMaterial.name !== spoiledName(data.material)) {
      batch.spoiledMaterial?.dispose();
      batch.spoiledMaterial = tintedCopy(data.material, SPOILED_TINT);
      batch.spoiledMaterial.name = spoiledName(data.material);
    }
    const own = FRESH_COLORS[kind];
    if (own && batch.freshMaterial?.name !== recolouredName(data.material)) {
      batch.freshMaterial?.dispose();
      batch.freshMaterial = tintedCopy(data.material, own);
      batch.freshMaterial.name = recolouredName(data.material);
    }
    const clear = CLEAR_WATER.has(kind) ? this.#water : null;
    batch.fresh.castShadow = clear === null;
    place(batch.fresh, lod.geometry, fresh, clear ?? batch.freshMaterial ?? data.material);
    place(batch.spoiled, lod.geometry, spoiled, batch.spoiledMaterial);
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
