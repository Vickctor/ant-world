import type { ThingKind } from '@application/controllers/ThingController';
import { FOOD_BALANCE } from '@content/balance/food';
import { PLANT_SHAPES } from '@content/blueprints/plantShapes';
import { type ForestLayout, logCircles, saplingTrunkMm } from '@domain/world/ForestLayout';
import type { BushSpecies, SaplingSpecies, TrunkSpecies } from '@domain/world/forestSpecies';
import type { GardenGround } from '@domain/world/GardenGround';
import { UPRIGHT_FLOATS } from '@view3d/picking/uprightPick';
import { type SproutKind, sproutNumber } from '@view3d/scene/undergrowthYear';
import { BUSH_TALL } from './models/plantCopies';
import { TRUNK_TOP_MM } from './models/woodCopies';

/** The forest's things as cylinders a click finds (M5-02e), and what each one is. */
export interface ThingSpots {
  /** UPRIGHT_FLOATS numbers each (uprightPick.ts). */
  readonly cylinders: Float64Array;
  readonly kinds: readonly ThingKind[];
  /** Those that are above the ground only in their season (M7-04): their place in the lists. */
  readonly sprouts: readonly Sprout[];
}

export interface Sprout {
  readonly at: number;
  readonly kind: SproutKind;
  readonly own: number;
}

/** A cylinder reaches this far under the ground, so a click at a thing's foot finds it (mm). */
const FOOT_MM = 20;
/** The big trunks rise out of the picture. */
const TRUNK_MM = TRUNK_TOP_MM;

/**
 * A dandelion's flower stalk as a click finds it: round its foot wide enough for the stalk's lean
 * and the aphid barn's shell, from above its rosette (which the ground point finds) to over its
 * flower (mm).
 */
const STALK = { radiusMm: 12, fromMm: 15, overMm: 6 } as const;

/** Each species' card (M5-02f, ADR-0093). */
const TRUNK_THING = { pine: 'tree', oak: 'oak' } as const satisfies Record<TrunkSpecies, ThingKind>;
const SAPLING_THING = {
  pine: 'sapling',
  oak: 'oakSapling',
  apple: 'appleTree',
  pear: 'pearTree',
} as const satisfies Record<SaplingSpecies, ThingKind>;
const BUSH_THING = {
  raspberry: 'raspberryBush',
  blackberry: 'blackberryBush',
  bilberry: 'bilberryBush',
  hazel: 'hazelBush',
  sloe: 'sloeBush',
} as const satisfies Record<BushSpecies, ThingKind>;

/**
 * Where the forest's things are, as they are drawn (forestMesh.ts, models/, M7-02): a trunk,
 * a sapling's stem and crown, a log as a row of short cylinders, the low things as discs. The
 * clearing's stones, fallen leaves and the midden too. The dandelions have a card of their own.
 */
export function thingSpots(ground: GardenGround): ThingSpots {
  const out = new SpotList(ground);
  if (ground.forest) addForest(out, ground.forest, ground.halfMm);
  const { stones, leaves, midden } = ground.blueprint;
  for (const s of stones) out.add('stone', s.x, s.z, s.radiusMm, s.radiusMm * 0.6);
  const leafMm = FOOD_BALANCE.placement.leafRadiusMm * 0.8;
  for (const l of leaves) out.add('leaf', l.x, l.z, leafMm * l.scale, 3);
  out.add('midden', midden.x, midden.z, midden.radiusMm, 5);
  return out.done();
}

/** The tall things: trunks, saplings (stem and crown) and logs (a row of short cylinders). */
function addForest(out: SpotList, forest: ForestLayout, halfMm: number): void {
  for (const t of forest.trunks) out.add(TRUNK_THING[t.species], t.x, t.z, t.radiusMm, TRUNK_MM);
  for (const s of forest.saplings) {
    const kind = SAPLING_THING[s.species];
    out.add(kind, s.x, s.z, Math.max(5, saplingTrunkMm(s.heightMm) * 1.5), s.heightMm);
    out.add(kind, s.x, s.z, s.heightMm * 0.3, s.heightMm * 1.25, s.heightMm * 0.7);
  }
  for (const log of forest.logs) {
    for (const c of logCircles(log, halfMm))
      out.add('log', c.x, c.z, log.thickMm, log.thickMm * 1.75);
  }
  for (const b of forest.bushes) {
    out.add(BUSH_THING[b.species], b.x, b.z, b.radiusMm, b.radiusMm * BUSH_TALL[b.species]);
  }
  addLow(out, forest);
}

/** The low things, as discs a little above the ground. */
function addLow(out: SpotList, forest: ForestLayout): void {
  for (const s of forest.stones) out.add('stone', s.x, s.z, s.radiusMm, s.radiusMm * 0.6);
  for (const f of forest.flowerClumps) {
    const strawberry = f.species === 'strawberry';
    if (!strawberry) out.sprout('flower', f.seed);
    out.add(strawberry ? 'strawberryPatch' : 'flowers', f.x, f.z, 20, strawberry ? 18 : 55);
  }
  for (const m of forest.mushrooms) {
    out.sprout('mushroom', m.seed);
    out.add('mushroom', m.x, m.z, 14, 42);
  }
  for (const f of forest.ferns) {
    out.sprout('fern', f.seed);
    out.add('fern', f.x, f.z, 50, 50);
  }
  for (const m of forest.moss) out.add('moss', m.x, m.z, 22, 9);
}

class SpotList {
  readonly #ground: GardenGround;
  readonly #numbers: number[] = [];
  readonly #kinds: ThingKind[] = [];
  readonly #sprouts: Sprout[] = [];

  constructor(ground: GardenGround) {
    this.#ground = ground;
  }

  /** The next thing added is one of `kind`, from `seed`. */
  sprout(kind: SproutKind, seed: number): void {
    this.#sprouts.push({ at: this.#kinds.length, kind, own: sproutNumber(seed) });
  }

  /** A cylinder from `fromMm` (below the ground by FOOT_MM at 0) to `topMm` over the ground. */
  add(kind: ThingKind, x: number, z: number, radius: number, topMm: number, fromMm = 0): void {
    const base = this.#ground.terrain.heightAt(x, z);
    const bottom = fromMm > 0 ? base + fromMm : base - FOOT_MM;
    this.#numbers.push(x, z, radius, bottom, base + topMm);
    this.#kinds.push(kind);
  }

  done(): ThingSpots {
    if (this.#numbers.length !== this.#kinds.length * UPRIGHT_FLOATS) {
      throw new RangeError('Every cylinder has its kind');
    }
    return {
      cylinders: Float64Array.from(this.#numbers),
      kinds: this.#kinds,
      sprouts: this.#sprouts,
    };
  }
}

/**
 * The garden's dandelions' stalks as cylinders a click finds, by the plants' order in the
 * blueprint: the stalk and the aphid barn round it stand high over the ground point.
 */
export function plantStalks(ground: GardenGround): Float64Array {
  const stalk = PLANT_SHAPES.dandelion.stalk.points;
  const topMm = (stalk[stalk.length - 1]?.[2] ?? 0) + STALK.overMm;
  const out: number[] = [];
  for (const plant of ground.blueprint.plants) {
    const base = ground.terrain.heightAt(plant.x, plant.z);
    out.push(plant.x, plant.z, STALK.radiusMm, base + STALK.fromMm, base + topMm);
  }
  return Float64Array.from(out);
}
