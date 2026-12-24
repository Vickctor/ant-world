import type { Hashable, StateHasher } from '../core/StateHasher';

export const FOOD_KINDS = [
  'honeydew',
  'insect',
  'seeds',
  'biscuit',
  'apple',
  'water',
  'preyBeetle',
  'preyNymph',
  'preyLarva',
  'preyCaterpillar',
  'preySpider',
  'puddle',
  'strawberry',
  'raspberry',
  'blackberry',
  'bilberry',
  'sloe',
  'wildApple',
  'wildPear',
  'acorn',
  'hazelnut',
  'resin',
  'needles',
  'violetSeed',
  'preyCarabus',
  'preyGrub',
  'preyElater',
  'chitin',
  'bigCaterpillar',
  'woodGrubs',
  'nectar',
  'earthworm',
  'depot',
] as const;
/**
 * What lies in the garden (docs/PLAN.md "Élelem és források"); `water` is a rain drop (M1-09),
 * drunk like honeydew; the prey kinds are insects a squad killed (MS-09); `puddle` is a small
 * puddle rain leaves (M5-02d); the nine after it fall from the forest's plants (M5-02f, ADR-0093);
 * the three after those are the forest's rare materials (M5-05a), which only squads fetch, then
 * the rare prey's meat and its chitin (M5-05b), a rare material too; then spring's feast
 * (M5-03b), the special areas' own food (M7-07), and what the haulers put by in a depot (M8-03).
 * New kinds go last, so the older ones keep their codes. `biscuit` and `apple` no longer come;
 * an old save's pieces lie on until they are gone.
 */
export type FoodKind = (typeof FOOD_KINDS)[number];

/** The forest's rare materials (M5-05a): kept in the treasury, never eaten. */
export const MATERIAL_KINDS = ['resin', 'needles', 'violetSeed', 'chitin'] as const;
export type MaterialKind = (typeof MATERIAL_KINDS)[number];

export function isMaterialKind(kind: FoodKind): kind is MaterialKind {
  return (MATERIAL_KINDS as readonly string[]).includes(kind);
}

export function isFoodKind(value: unknown): value is FoodKind {
  return typeof value === 'string' && (FOOD_KINDS as readonly string[]).includes(value);
}

/** A piece of food as plain data: what the save holds and the spawner draws. */
export interface FoodItemData {
  /** From the slot that brought it (ADR-0023). */
  readonly id: number;
  readonly kind: FoodKind;
  /** The model's scale: the size variant. */
  readonly scale: number;
  /** Where it lies on the garden ground (mm) and which way it faces (rad). */
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  /** Garden times (ms): when it turned up, when it starts to spoil, when it is gone. */
  readonly appearedAt: number;
  readonly freshUntil: number;
  readonly goneAt: number;
  readonly spoiled: boolean;
  readonly sugarMg: number;
  readonly proteinMg: number;
  /** Water in it (mg; a rain drop's, schema 8). */
  readonly waterMg: number;
  /** Food the ants have taken from it so far (sugar, protein and water, mg; schema 5). */
  readonly takenMg: number;
  /** A rare material's mass (M5-05a, mg); none in food, and in saves from before it. */
  readonly materialMg?: number;
}

/** What an ant takes from a piece of food: its nutrients and water, in mg. */
export interface FoodLoad {
  sugarMg: number;
  proteinMg: number;
  waterMg: number;
  /** A rare material (M5-05a). */
  materialMg: number;
}

/** Below this much food left (mg) a piece is eaten up. */
export const FOOD_EMPTY_MG = 1e-6;

/**
 * A piece of food in the garden (M1-05). Where it is and when it spoils are fixed when it
 * turns up; the ants take from it, a bite or a crop at a time (M1-06), until it is eaten up.
 */
export class FoodItem implements Hashable {
  readonly id: number;
  readonly kind: FoodKind;
  readonly scale: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly appearedAt: number;
  #freshUntil: number;
  #goneAt: number;
  #spoiled: boolean;
  #sugarMg: number;
  #proteinMg: number;
  #waterMg: number;
  #materialMg: number;
  #takenMg: number;
  /** A fallen fruit going soft and brown (M5-02f): not saved, it follows from its age. */
  #rotting = false;
  #rotsAt = Number.POSITIVE_INFINITY;

  constructor(data: FoodItemData) {
    if (!(data.appearedAt <= data.freshUntil && data.freshUntil <= data.goneAt)) {
      throw new RangeError(`Food ${data.id}: its times are out of order`);
    }
    this.id = data.id;
    this.kind = data.kind;
    this.scale = data.scale;
    this.x = data.x;
    this.z = data.z;
    this.yaw = data.yaw;
    this.appearedAt = data.appearedAt;
    this.#freshUntil = data.freshUntil;
    this.#goneAt = data.goneAt;
    this.#spoiled = data.spoiled;
    this.#sugarMg = data.sugarMg;
    this.#proteinMg = data.proteinMg;
    this.#waterMg = data.waterMg;
    this.#materialMg = data.materialMg ?? 0;
    this.#takenMg = data.takenMg;
  }

  get freshUntil(): number {
    return this.#freshUntil;
  }

  get goneAt(): number {
    return this.#goneAt;
  }

  get spoiled(): boolean {
    return this.#spoiled;
  }

  get sugarMg(): number {
    return this.#sugarMg;
  }

  get proteinMg(): number {
    return this.#proteinMg;
  }

  get waterMg(): number {
    return this.#waterMg;
  }

  get materialMg(): number {
    return this.#materialMg;
  }

  get takenMg(): number {
    return this.#takenMg;
  }

  /** Food left in it, mg. */
  get leftMg(): number {
    return this.#sugarMg + this.#proteinMg + this.#waterMg + this.#materialMg;
  }

  /** How much of it is left, 1 when untouched. */
  get leftShare(): number {
    const total = this.leftMg + this.#takenMg;
    return total > 0 ? this.leftMg / total : 0;
  }

  get eaten(): boolean {
    return this.leftMg <= FOOD_EMPTY_MG;
  }

  /**
   * Takes up to `mg` of what is in it, sugar, protein, water and material in their proportion,
   * into `load`; returns how much it took.
   */
  take(mg: number, load: FoodLoad): number {
    if (!Number.isFinite(mg) || mg < 0) throw new RangeError(`Bad bite: ${mg}`);
    const left = this.leftMg;
    const taken = Math.min(mg, left);
    if (taken <= 0) {
      emptyLoad(load);
      return 0;
    }
    const sugar = (this.#sugarMg * taken) / left;
    const water = (this.#waterMg * taken) / left;
    const material = (this.#materialMg * taken) / left;
    const protein = Math.max(0, taken - sugar - water - material);
    this.#sugarMg = Math.max(0, this.#sugarMg - sugar);
    this.#proteinMg = Math.max(0, this.#proteinMg - protein);
    this.#waterMg = Math.max(0, this.#waterMg - water);
    this.#materialMg = Math.max(0, this.#materialMg - material);
    this.#takenMg += taken;
    load.sugarMg = sugar;
    load.proteinMg = protein;
    load.waterMg = water;
    load.materialMg = material;
    return taken;
  }

  /**
   * `load` is put on it (a depot's stock, M8-03), good till `freshUntil` and gone at `goneAt` by
   * itself: the whole lasts as long as its parts do on average, by their mass.
   */
  put(load: FoodLoad, freshUntil: number, goneAt: number): void {
    const mg = load.sugarMg + load.proteinMg + load.waterMg;
    if (!(mg > 0)) return;
    const part = mg / (this.leftMg + mg);
    this.#freshUntil += (freshUntil - this.#freshUntil) * part;
    this.#goneAt += (goneAt - this.#goneAt) * part;
    this.#sugarMg += load.sugarMg;
    this.#proteinMg += load.proteinMg;
    this.#waterMg += load.waterMg;
    // How full it is counts from its fullest, not from all that ever went through it.
    this.#takenMg = Math.max(0, this.#takenMg - mg);
  }

  /** It has started to spoil: the ants leave it from M1-06 on. */
  spoil(): void {
    this.#spoiled = true;
  }

  /** A fallen fruit that rots: the ants drink its juice all the same (M5-02f). */
  get rotting(): boolean {
    return this.#rotting;
  }

  /** When it rots (garden ms); never for what does not rot, or before the food system says. */
  get rotsAt(): number {
    return this.#rotsAt;
  }

  willRot(at: number): void {
    this.#rotsAt = at;
  }

  rot(): void {
    this.#rotting = true;
  }

  data(): FoodItemData {
    return {
      id: this.id,
      kind: this.kind,
      scale: this.scale,
      x: this.x,
      z: this.z,
      yaw: this.yaw,
      appearedAt: this.appearedAt,
      freshUntil: this.freshUntil,
      goneAt: this.goneAt,
      spoiled: this.#spoiled,
      sugarMg: this.#sugarMg,
      proteinMg: this.#proteinMg,
      waterMg: this.#waterMg,
      takenMg: this.#takenMg,
      ...(this.#materialMg > 0 ? { materialMg: this.#materialMg } : {}),
    };
  }

  hashInto(hasher: StateHasher): void {
    hasher
      .float64(this.id)
      .string(this.kind)
      .float64(this.scale)
      .float64(this.x)
      .float64(this.z)
      .float64(this.yaw)
      .float64(this.appearedAt)
      .float64(this.freshUntil)
      .float64(this.goneAt)
      .bool(this.#spoiled)
      .float64(this.#sugarMg)
      .float64(this.#proteinMg)
      .float64(this.#waterMg)
      .float64(this.#takenMg);
    if (this.#materialMg > 0) hasher.float64(this.#materialMg);
  }
}

/** Nothing taken. */
export function emptyLoad(load: FoodLoad): void {
  load.sugarMg = 0;
  load.proteinMg = 0;
  load.waterMg = 0;
  load.materialMg = 0;
}
