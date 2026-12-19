import { FNV_START, fnvWord, hashString, mix32 } from '../core/hash';
import type { Rng } from '../core/Rng';
import { SeededRng } from '../core/SeededRng';
import { MS_PER_HOUR } from '../core/units';
import { ALWAYS_SUMMER, type Season, type SeasonOf } from '../time/Season';
import type { FarFoodBalance, FarFoodBand } from './FarFoodBand';
import { FOOD_KINDS, FoodItem, type FoodKind } from './FoodItem';
import type { ForestRegions } from './ForestRegions';
import { type FruitBalance, FruitBearers } from './FruitBearers';
import type { GardenGround } from './GardenGround';

/** How the ants carry a kind of food home: a bite in the mandibles, or a crop full of liquid. */
export type CarryMode = 'bite' | 'crop';

export interface FoodKindBalance {
  /** How often this kind comes, against the others' weights. */
  readonly weight: number;
  readonly sugarMg: number;
  readonly proteinMg: number;
  /** Water in it (mg): a rain drop's (M1-09). */
  readonly waterMg: number;
  /** Its whole mass (mg) at scale 1: the bites or crops it gives hold this mass's food. */
  readonly freshMg: number;
  /** Its footprint's radius (mm) at scale 1: the ants gather around it. */
  readonly radiusMm: number;
  readonly carry: CarryMode;
  /** Garden hours it stays fresh, and after which it is gone. */
  readonly freshHours: number;
  readonly lastsHours: number;
  /** A fallen fruit (M5-02f): garden hours after which it rots, still good to the ants. */
  readonly rotsHours?: number;
}

/** The random food's numbers (content/balance/food.ts). */
export interface FoodBalance {
  readonly slotMs: number;
  readonly chancePerSlot: number;
  /** The forest's own draw (M7-02): a share of `chancePerSlot`, 0 where there is no forest. */
  readonly forestChance: number;
  /** The 20 m forest's band round the explored regions (M7-02c2b); none without. */
  readonly far?: FarFoodBalance;
  /** What falls from the forest's plants (M5-02f); none without. */
  readonly fruit?: FruitBalance;
  readonly kinds: Readonly<Record<FoodKind, FoodKindBalance>>;
  /**
   * The seasons (M4-01): a share of `chancePerSlot`, and of each kind's weight (1 where a kind
   * is not named).
   */
  readonly seasons: Readonly<Record<Season, SeasonFood>>;
  readonly sizes: readonly { readonly scale: number; readonly weight: number }[];
  readonly placement: {
    readonly edgeMarginMm: number;
    readonly maxLawn: number;
    readonly clearanceMm: number;
    readonly leafRadiusMm: number;
    readonly entranceClearMm: number;
    readonly attempts: number;
  };
  /** Where the debug panel drops food: this far from the entrance (mm). */
  readonly debugDropRingMm: readonly [number, number];
}

/** What a season brings (M4-01). */
export interface SeasonFood {
  readonly chance: number;
  readonly weights: Readonly<Partial<Record<FoodKind, number>>>;
}

/** What rain does to the garden's food (content/balance/weather.ts, M1-09). */
export interface RainFoodBalance {
  /** Every slot of rain leaves a drop with `chance`, at most `perSlot` of them. */
  readonly drops: { readonly chance: number; readonly perSlot: number };
  /** And a puddle with `chance` (M5-02d, ADR-0092). */
  readonly puddles: { readonly chance: number };
  /** In the hours after rain dead insects come `insectWeight` times as often. */
  readonly afterRain: { readonly hours: number; readonly insectWeight: number };
}

/** The weather in a food slot (M1-09): rain brings drops instead of food, and after it insects. */
export interface SlotWeather {
  readonly raining: boolean;
  readonly afterRain: boolean;
}

export const DRY_SLOT: SlotWeather = { raining: false, afterRain: false };

/** Food ids: a slot's index times this, so a slot can bring more than one piece. */
export const FOOD_IDS_PER_SLOT = 8;

const SLOT_SALT = hashString('food-slot');
const FOREST_SALT = hashString('forest-food-slot');
/** The forest's piece of a slot takes the id after the clearing's (M7-02), a fruit the next. */
const FOREST_ID = 1;
const FRUIT_ID = 2;
const FRUIT_SALT = hashString('fruit-slot');
/** The 20 m forest's piece (M7-02c2b) takes the id after the fruit's. */
const FAR_ID = 3;
const FAR_SALT = hashString('far-food-slot');
const DROP_SALT = hashString('drop-slot');

/**
 * Decides what one time slot brings (docs/ARCHITECTURE.md "Évszak, időjárás és a véletlen
 * világ"): every slot draws from its own stream, seeded from the game's seed and the slot's
 * index, so a slot brings the same food whether it passes in a live step or in a long one.
 * Food lands on bare soil, clear of stones, plants, fallen leaves and the nest.
 */
export class FoodSpawner {
  readonly #seed: number;
  readonly #ground: GardenGround;
  readonly #balance: FoodBalance;
  readonly #rain: RainFoodBalance | null;
  readonly #seasons: SeasonOf;
  readonly #fruit: FruitBearers | null;
  readonly #far: FarFoodBand | null;
  readonly #isFree = (x: number, z: number): boolean => this.#free(x, z);

  constructor(
    seed: number,
    ground: GardenGround,
    balance: FoodBalance,
    rain: RainFoodBalance | null = null,
    seasons: SeasonOf = ALWAYS_SUMMER,
    far: FarFoodBand | null = null,
  ) {
    if (rain && rain.drops.perSlot >= FOOD_IDS_PER_SLOT - FAR_ID - 1) {
      throw new RangeError(`At most ${FOOD_IDS_PER_SLOT - FAR_ID - 2} drops fit in a slot's ids`);
    }
    this.#far = far;
    this.#seed = seed >>> 0;
    this.#ground = ground;
    this.#balance = balance;
    this.#rain = rain;
    this.#seasons = seasons;
    this.#fruit = balance.fruit ? new FruitBearers(ground.forest, balance.fruit) : null;
  }

  /**
   * The food slot `slot` brings, or null; it turns up when the slot ends. A slot of rain
   * brings none (only drops); in the hours after rain insects come more often (M1-09). The
   * season (M4-01) sets how often food comes, and what.
   */
  draw(slot: number, weather: SlotWeather = DRY_SLOT): FoodItem | null {
    const balance = this.#balance;
    if (weather.raining && this.#rain) return null;
    const rng = new SeededRng(mix32(fnvWord(fnvWord(FNV_START ^ SLOT_SALT, this.#seed), slot)));
    const season = balance.seasons[this.#seasons.seasonAt(slot * balance.slotMs)];
    if (!rng.chance(balance.chancePerSlot * season.chance)) return null;
    const insects = weather.afterRain ? (this.#rain?.afterRain.insectWeight ?? 1) : 1;
    const kind = pickKind(rng, balance, insects, season);
    const size = pickSize(rng, balance);
    const yaw = rng.float() * 2 * Math.PI;
    const spot = this.#place(rng);
    if (!spot) return null;
    const appearedAt = (slot + 1) * balance.slotMs;
    return this.#make(kind, size, spot.x, spot.z, yaw, slot * FOOD_IDS_PER_SLOT, appearedAt);
  }

  /**
   * The forest's piece of slot `slot` (M7-02, ADR-0088), or null: drawn from a stream of its
   * own, so the clearing's food stays what it was. It lies anywhere in the forest round the
   * clearing; the scouts find it. Rain stops it as it stops the clearing's.
   */
  drawForest(slot: number, weather: SlotWeather = DRY_SLOT): FoodItem | null {
    const share = this.#balance.forestChance;
    if (!this.#ground.forest || share <= 0 || (weather.raining && this.#rain)) return null;
    return this.#wild(slot, FOREST_SALT, share, weather, FOREST_ID, null);
  }

  /**
   * The 20 m forest's piece of slot `slot` (M7-02c2b, ADR-0098), or null: in the band round the
   * regions the ants know, from a stream of its own, the more often the more of them.
   */
  drawFar(slot: number, regions: ForestRegions | null, weather = DRY_SLOT): FoodItem | null {
    const band = this.#far;
    const strength = band ? band.strength(regions) : 0;
    if (!band || !regions || strength <= 0 || (weather.raining && this.#rain)) return null;
    return this.#wild(slot, FAR_SALT, band.chance * strength, weather, FAR_ID, regions);
  }

  /** A forest's piece: in the fine forest, or in the far band round `regions` when given. */
  #wild(
    slot: number,
    salt: number,
    share: number,
    weather: SlotWeather,
    idOffset: number,
    regions: ForestRegions | null,
  ): FoodItem | null {
    const balance = this.#balance;
    const rng = new SeededRng(mix32(fnvWord(fnvWord(FNV_START ^ salt, this.#seed), slot)));
    const season = balance.seasons[this.#seasons.seasonAt(slot * balance.slotMs)];
    if (!rng.chance(balance.chancePerSlot * share * season.chance)) return null;
    const insects = weather.afterRain ? (this.#rain?.afterRain.insectWeight ?? 1) : 1;
    const kind = pickKind(rng, balance, insects, season);
    const size = pickSize(rng, balance);
    const yaw = rng.float() * 2 * Math.PI;
    const spot =
      regions && this.#far
        ? this.#far.spot(rng, regions)
        : this.#placeIn(rng, this.#ground.halfMm, true);
    if (!spot) return null;
    const id = slot * FOOD_IDS_PER_SLOT + idOffset;
    return this.#make(kind, size, spot.x, spot.z, yaw, id, (slot + 1) * balance.slotMs);
  }

  /**
   * The fruit slot `slot` drops (M5-02f, ADR-0093), or null: from a stream of its own, under a
   * plant whose fruit is in season. Rain stops it as it stops the rest.
   */
  drawFruit(slot: number, weather: SlotWeather = DRY_SLOT): FoodItem | null {
    const balance = this.#balance;
    const fruit = this.#fruit;
    if (!fruit || !balance.fruit || (weather.raining && this.#rain)) return null;
    const rng = new SeededRng(mix32(fnvWord(fnvWord(FNV_START ^ FRUIT_SALT, this.#seed), slot)));
    const season = this.#seasons.seasonAt(slot * balance.slotMs);
    if (!rng.chance(balance.fruit.chancePerSlot)) return null;
    const bearer = fruit.pick(rng, season);
    if (!bearer) return null;
    const size = pickSize(rng, balance);
    const yaw = rng.float() * 2 * Math.PI;
    const spot = fruit.spotUnder(bearer, rng, balance.placement.attempts, this.#isFree);
    if (!spot) return null;
    const id = slot * FOOD_IDS_PER_SLOT + FRUIT_ID;
    return this.#make(bearer.kind, size, spot.x, spot.z, yaw, id, (slot + 1) * balance.slotMs);
  }

  /**
   * The rain drops a slot of rain leaves (M1-09), and now and then a puddle (M5-02d): into
   * `out`, turning up when the slot ends; returns how many. They take the slot's last ids, the
   * puddle the one before the drops', the debug panel's drops its first ones.
   */
  drops(slot: number, out: FoodItem[]): number {
    const rain = this.#rain;
    if (!rain) return 0;
    const rng = new SeededRng(mix32(fnvWord(fnvWord(FNV_START ^ DROP_SALT, this.#seed), slot)));
    let made = 0;
    for (let k = 0; k < rain.drops.perSlot; k++) {
      if (!rng.chance(rain.drops.chance)) continue;
      const size = pickSize(rng, this.#balance);
      const yaw = rng.float() * 2 * Math.PI;
      const spot = this.#place(rng);
      if (!spot) continue;
      const id = slot * FOOD_IDS_PER_SLOT + FOOD_IDS_PER_SLOT - 1 - k;
      out.push(
        this.#make('water', size, spot.x, spot.z, yaw, id, (slot + 1) * this.#balance.slotMs),
      );
      made++;
    }
    return made + this.#puddle(slot, rng, out);
  }

  /** A puddle the slot of rain may leave (M5-02d): after the drops, from the same draw. */
  #puddle(slot: number, rng: Rng, out: FoodItem[]): number {
    const rain = this.#rain;
    if (!rain || !rng.chance(rain.puddles.chance)) return 0;
    const size = pickSize(rng, this.#balance);
    const yaw = rng.float() * 2 * Math.PI;
    const spot = this.#place(rng);
    if (!spot) return 0;
    const id = slot * FOOD_IDS_PER_SLOT + FOOD_IDS_PER_SLOT - 1 - rain.drops.perSlot;
    out.push(
      this.#make('puddle', size, spot.x, spot.z, yaw, id, (slot + 1) * this.#balance.slotMs),
    );
    return 1;
  }

  /**
   * A middle-sized piece of `kind` the debug panel drops (M1-06): on free ground in a ring
   * around the entrance, turning up at garden time `now`. Null when no spot was free.
   */
  drop(kind: FoodKind, id: number, now: number, rng: Rng): FoodItem | null {
    const [inner, outer] = this.#balance.debugDropRingMm;
    const { x: ex, z: ez } = this.#ground.blueprint.entrance;
    for (let attempt = 0; attempt < this.#balance.placement.attempts; attempt++) {
      const angle = rng.float() * 2 * Math.PI;
      const radius = inner + (outer - inner) * rng.float();
      const x = ex + Math.cos(angle) * radius;
      const z = ez + Math.sin(angle) * radius;
      if (Math.abs(x) > this.#ground.halfMm - this.#balance.placement.edgeMarginMm) continue;
      if (Math.abs(z) > this.#ground.halfMm - this.#balance.placement.edgeMarginMm) continue;
      if (this.#free(x, z)) return this.#make(kind, 1, x, z, rng.float() * 2 * Math.PI, id, now);
    }
    return null;
  }

  /**
   * `share` of a killed insect of `kind` (MS-09), lying at (x, z) from garden time `now`: a piece
   * torn off is the smaller for it.
   */
  leave(
    kind: FoodKind,
    id: number,
    { x, z, yaw }: { readonly x: number; readonly z: number; readonly yaw: number },
    now: number,
    share: number,
  ): FoodItem {
    return this.#make(kind, Math.cbrt(share), x, z, yaw, id, now);
  }

  #make(
    kind: FoodKind,
    size: number,
    x: number,
    z: number,
    yaw: number,
    id: number,
    appearedAt: number,
  ): FoodItem {
    const k = this.#balance.kinds[kind];
    const volume = size * size * size;
    return new FoodItem({
      id,
      kind,
      scale: size,
      x,
      z,
      yaw,
      appearedAt,
      freshUntil: appearedAt + k.freshHours * MS_PER_HOUR,
      goneAt: appearedAt + k.lastsHours * MS_PER_HOUR,
      spoiled: false,
      sugarMg: k.sugarMg * volume,
      proteinMg: k.proteinMg * volume,
      waterMg: k.waterMg * volume,
      takenMg: 0,
    });
  }

  /** A free spot in the old patch: the clearing, where the forest has one (M7-02). */
  #place(rng: Rng): { x: number; z: number } | null {
    const ground = this.#ground;
    return this.#placeIn(rng, (ground.blueprint.forest?.patchMm ?? 2 * ground.halfMm) / 2, false);
  }

  /** A free spot within `halfMm` of the middle; in the forest only, when `forest`. */
  #placeIn(rng: Rng, halfMm: number, forest: boolean): { x: number; z: number } | null {
    const p = this.#balance.placement;
    const half = halfMm - p.edgeMarginMm;
    for (let attempt = 0; attempt < p.attempts * (forest ? 2 : 1); attempt++) {
      const x = (rng.float() * 2 - 1) * half;
      const z = (rng.float() * 2 - 1) * half;
      if (forest && !this.#ground.inForest(x, z)) continue;
      if (this.#free(x, z)) return { x, z };
    }
    return null;
  }

  #free(x: number, z: number): boolean {
    const p = this.#balance.placement;
    const ground = this.#ground;
    const b = ground.blueprint;
    // The forest floor is litter and moss, not lawn: food lies on it all the same (M7-02).
    if (!ground.inForest(x, z) && ground.lawn(x, z) > p.maxLawn) return false;
    if (Math.hypot(x - b.entrance.x, z - b.entrance.z) < p.entranceClearMm) return false;
    if (Math.hypot(x - b.midden.x, z - b.midden.z) < b.midden.radiusMm + p.clearanceMm) {
      return false;
    }
    for (const o of ground.obstacles) {
      if (Math.hypot(x - o.x, z - o.z) < o.radius + p.clearanceMm) return false;
    }
    for (const leaf of b.leaves) {
      if (Math.hypot(x - leaf.x, z - leaf.z) < p.leafRadiusMm * leaf.scale + p.clearanceMm) {
        return false;
      }
    }
    return true;
  }
}

function pickKind(rng: Rng, balance: FoodBalance, insects: number, season: SeasonFood): FoodKind {
  let total = 0;
  for (const kind of FOOD_KINDS) total += weightOf(balance, kind, insects, season);
  let roll = rng.float() * total;
  for (const kind of FOOD_KINDS) {
    roll -= weightOf(balance, kind, insects, season);
    if (roll < 0) return kind;
  }
  return FOOD_KINDS[FOOD_KINDS.length - 1] ?? 'honeydew';
}

function weightOf(
  balance: FoodBalance,
  kind: FoodKind,
  insects: number,
  season: SeasonFood,
): number {
  const weight = balance.kinds[kind].weight * (season.weights[kind] ?? 1);
  return kind === 'insect' ? weight * insects : weight;
}

function pickSize(rng: Rng, balance: FoodBalance): number {
  let total = 0;
  for (const size of balance.sizes) total += size.weight;
  let roll = rng.float() * total;
  for (const size of balance.sizes) {
    roll -= size.weight;
    if (roll < 0) return size.scale;
  }
  return balance.sizes[balance.sizes.length - 1]?.scale ?? 1;
}
