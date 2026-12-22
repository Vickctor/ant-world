import { FNV_START, fnvWord, hashString, mix32 } from '../core/hash';
import type { Rng } from '../core/Rng';
import { SeededRng } from '../core/SeededRng';
import { ALWAYS_SUMMER, type Season, type SeasonOf } from '../time/Season';
import type { FoodItem, MaterialKind } from './FoodItem';
import { type ForestLayout, saplingTrunkMm } from './ForestLayout';
import { DRY_SLOT, FOOD_IDS_PER_SLOT, SLOT_IDS, type SlotWeather } from './foodSlots';

/** The rare materials that turn up by themselves; the chitin is left by killed prey (M5-05b). */
export type GrownKind = Exclude<MaterialKind, 'chitin'>;

/** Where the forest's rare materials turn up (content/balance/food.ts `materials`, M5-05a). */
export interface MaterialBalance {
  readonly chancePerSlot: number;
  readonly weights: Readonly<Record<GrownKind, number>>;
  readonly seasons: Readonly<Record<GrownKind, Readonly<Record<Season, number>>>>;
  /** Resin oozes within this many stem radii of a pine; its needles lie within these. */
  readonly resinReach: number;
  readonly needleReach: number;
  /** A violet's seeds fall within this far of its clump (mm). */
  readonly clumpMm: number;
}

/** A ring round a place where a material of `kind` can lie (mm). */
export interface MaterialPlace {
  readonly kind: GrownKind;
  readonly x: number;
  readonly z: number;
  readonly innerMm: number;
  readonly outerMm: number;
}

/** Puts a material of `kind` at (x, z) if the ground is free there; null where it is not. */
export type PlaceMaterial = (
  kind: GrownKind,
  id: number,
  spot: { readonly x: number; readonly z: number; readonly yaw: number },
  appearedAt: number,
) => FoodItem | null;

const MATERIAL_SALT = hashString('material-slot');
/** Clear of a stem by this much (mm), so the ants can stand round it. */
const STEM_CLEAR_MM = 3;
const ATTEMPTS = 8;

/**
 * The forest's rare materials (M5-05a): every slot, from a stream of its own, one may turn up at
 * a place of its kind (resin and needles under a pine, a violet's seeds by a flower clump), the
 * place drawn at random each time, so resin is never always under the same tree. Like the food,
 * it depends only on the slot, so live and away bring the same.
 */
export class MaterialSpawner {
  readonly places: readonly MaterialPlace[];
  readonly #seed: number;
  readonly #balance: MaterialBalance;
  readonly #seasons: SeasonOf;
  readonly #slotMs: number;
  readonly #place: PlaceMaterial;

  constructor(parts: {
    readonly seed: number;
    readonly forest: ForestLayout | null;
    readonly balance: MaterialBalance;
    readonly slotMs: number;
    readonly place: PlaceMaterial;
    readonly seasons?: SeasonOf;
  }) {
    this.#seed = parts.seed >>> 0;
    this.#balance = parts.balance;
    this.#slotMs = parts.slotMs;
    this.#place = parts.place;
    this.#seasons = parts.seasons ?? ALWAYS_SUMMER;
    this.places = parts.forest ? placesIn(parts.forest, parts.balance) : [];
  }

  /** The material slot `slot` brings, or null; rain brings none. */
  draw(slot: number, weather: SlotWeather = DRY_SLOT): FoodItem | null {
    if (weather.raining || this.places.length === 0) return null;
    const rng = new SeededRng(mix32(fnvWord(fnvWord(FNV_START ^ MATERIAL_SALT, this.#seed), slot)));
    if (!rng.chance(this.#balance.chancePerSlot)) return null;
    const season = this.#seasons.seasonAt(slot * this.#slotMs);
    const kind = this.#kind(rng, season);
    if (!kind) return null;
    const id = slot * FOOD_IDS_PER_SLOT + SLOT_IDS.material;
    const at = (slot + 1) * this.#slotMs;
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const spot = this.#spot(kind, rng);
      if (!spot) return null;
      const item = this.#place(kind, id, spot, at);
      if (item) return item;
    }
    return null;
  }

  /** A material in season, by its weight; null as often as the season has less of them. */
  #kind(rng: Rng, season: Season): GrownKind | null {
    const { weights, seasons } = this.#balance;
    let full = 0;
    let total = 0;
    for (const kind of KINDS) {
      full += weights[kind];
      total += weights[kind] * seasons[kind][season];
    }
    let roll = rng.float() * full;
    if (!(roll < total)) return null;
    for (const kind of KINDS) {
      roll -= weights[kind] * seasons[kind][season];
      if (roll < 0) return kind;
    }
    return null;
  }

  /** A spot at one of `kind`'s places, picked at random. */
  #spot(kind: GrownKind, rng: Rng): { x: number; z: number; yaw: number } | null {
    let count = 0;
    for (const place of this.places) if (place.kind === kind) count++;
    if (count === 0) return null;
    let pick = rng.int(count);
    for (const place of this.places) {
      if (place.kind !== kind || pick-- > 0) continue;
      const angle = rng.float() * 2 * Math.PI;
      const r = place.innerMm + (place.outerMm - place.innerMm) * Math.sqrt(rng.float());
      const x = place.x + Math.cos(angle) * r;
      const z = place.z + Math.sin(angle) * r;
      return { x, z, yaw: rng.float() * 2 * Math.PI };
    }
    return null;
  }
}

const KINDS: readonly GrownKind[] = ['resin', 'needles', 'violetSeed'];

/** The forest's places for each material: its pines (trunks and saplings), its flower clumps. */
function placesIn(forest: ForestLayout, balance: MaterialBalance): MaterialPlace[] {
  const out: MaterialPlace[] = [];
  const pine = (x: number, z: number, stemMm: number) => {
    const inner = stemMm + STEM_CLEAR_MM;
    out.push({
      kind: 'resin',
      x,
      z,
      innerMm: inner,
      outerMm: Math.max(inner + 3, stemMm * balance.resinReach),
    });
    out.push({
      kind: 'needles',
      x,
      z,
      innerMm: inner,
      outerMm: Math.max(inner + 6, stemMm * balance.needleReach),
    });
  };
  for (const t of forest.trunks) if (t.species === 'pine') pine(t.x, t.z, t.radiusMm);
  for (const s of forest.saplings) {
    if (s.species === 'pine') pine(s.x, s.z, saplingTrunkMm(s.heightMm));
  }
  for (const c of forest.flowerClumps) {
    if (c.species === 'flowers')
      out.push({ kind: 'violetSeed', x: c.x, z: c.z, innerMm: 0, outerMm: balance.clumpMm });
  }
  return out;
}
