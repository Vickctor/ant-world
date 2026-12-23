import { mix32 } from '../core/hash';

/** What the forest's floor is like (M7-04, ADR-0122): plain litter, or one of the areas. */
export const FOREST_AREAS = ['plain', 'ferny', 'mossy', 'flowery'] as const;
export type ForestArea = (typeof FOREST_AREAS)[number];
/** The areas that have a field of their own; the plain one is where none of them is. */
export type GrownArea = Exclude<ForestArea, 'plain'>;
const GROWN = ['ferny', 'mossy', 'flowery'] as const satisfies readonly GrownArea[];

/** The undergrowth's plants, whose number depends on the area. */
export const AREA_PLANTS = ['ferns', 'moss', 'mushrooms', 'flowerClumps'] as const;
export type AreaPlant = (typeof AREA_PLANTS)[number];
export type AreaPlants = Readonly<Record<AreaPlant, number>>;

/** Where the forest's areas lie and how fast the ants walk in them (content/blueprints/forestAreas.ts). */
export interface ForestAreasBlueprint {
  /** How densely the low plants grow in each area, against their number per square metre. */
  readonly plants: Readonly<Record<ForestArea, AreaPlants>>;
  readonly seed: number;
  /** About how far apart the middles of the patches of one kind are (mm). */
  readonly patchMm: number;
  /** A patch is where its kind's field (0 … 1) rises above this… */
  readonly from: Readonly<Record<GrownArea, number>>;
  /** …and it is all there this much higher: its soft edge. */
  readonly edge: number;
  /** The ants' pace in it, a share of their pace on plain litter. */
  readonly pace: Readonly<Record<ForestArea, number>>;
  /** Places with a soil of their own (M7-07): the special areas' circles, by their pace. */
  readonly paced?: readonly PacedPlace[];
}

export interface PacedPlace {
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
  readonly pace: number;
}

/** The fields are kept at points this far apart (mm), and read smoothly between them. */
const CELL_MM = 100;
const NO_PLACES: readonly PacedPlace[] = [];
/** Steps of a straight way's mean (mm). */
const WAY_STEP_MM = 100;

/**
 * The forest's areas (M7-04, ADR-0122): irregular patches of ferns, moss and flowers on the plain
 * litter, from a seed, the same in every game. They change gently what is there: how fast the ants
 * walk, and which food and insects turn up. The clearing is always plain. Never changes, so
 * nothing of it is saved.
 */
export class ForestAreas {
  readonly blueprint: ForestAreasBlueprint;
  /** Each plant's density where it is the thickest. */
  readonly #thickest: Readonly<Record<AreaPlant, number>>;
  readonly #halfMm: number;
  readonly #side: number;
  /** A field for each of `GROWN`, row by row. */
  readonly #fields: readonly Float32Array[];

  /** Over a ground of `2 × halfMm`; `inForest`: false on the clearing. */
  constructor(
    blueprint: ForestAreasBlueprint,
    halfMm: number,
    inForest: (x: number, z: number) => boolean,
  ) {
    this.blueprint = blueprint;
    this.#halfMm = halfMm;
    const most = (plant: AreaPlant) =>
      Math.max(...FOREST_AREAS.map((area) => blueprint.plants[area][plant]));
    this.#thickest = {
      ferns: most('ferns'),
      moss: most('moss'),
      mushrooms: most('mushrooms'),
      flowerClumps: most('flowerClumps'),
    };
    this.#side = Math.ceil((2 * halfMm) / CELL_MM) + 1;
    const { seed, patchMm } = blueprint;
    this.#fields = GROWN.map((_, k) => {
      const field = new Float32Array(this.#side * this.#side);
      for (let v = 0; v < field.length; v++) {
        const x = (v % this.#side) * CELL_MM - halfMm;
        const z = Math.floor(v / this.#side) * CELL_MM - halfMm;
        if (inForest(x, z)) field[v] = blotches(x / patchMm, z / patchMm, seed + k * 101);
      }
      return field;
    });
  }

  /** The area at (x, z): the kind whose patch is the strongest there, or the plain litter. */
  at(x: number, z: number): ForestArea {
    let best: ForestArea = 'plain';
    let most = 0;
    for (let k = 0; k < GROWN.length; k++) {
      const kind = GROWN[k] ?? 'ferny';
      const over = this.#read(k, x, z) - this.blueprint.from[kind];
      if (over <= most) continue;
      most = over;
      best = kind;
    }
    return best;
  }

  /** How much of a `kind` patch (x, z) lies in, 0 … 1: soft at its edge, for the view. */
  share(kind: GrownArea, x: number, z: number): number {
    if (this.at(x, z) !== kind) return 0;
    const over = this.#read(GROWN.indexOf(kind), x, z) - this.blueprint.from[kind];
    return Math.min(1, over / this.blueprint.edge);
  }

  /** How fast the ants walk at (x, z), a share of their pace on plain litter. */
  paceAt(x: number, z: number): number {
    for (const place of this.blueprint.paced ?? NO_PLACES) {
      if (Math.hypot(x - place.x, z - place.z) <= place.radiusMm) return place.pace;
    }
    return this.blueprint.pace[this.at(x, z)];
  }

  /** How many times its usual number of `plant` grows where it is the thickest. */
  thickest(plant: AreaPlant): number {
    return this.#thickest[plant];
  }

  /**
   * Whether a `plant` tried at (x, z) grows there; `roll` 0 … 1: its own chance. Tried `thickest`
   * times as often as usual, each area gets its own density.
   */
  grows(plant: AreaPlant, x: number, z: number, roll: number): boolean {
    return roll * this.#thickest[plant] < this.blueprint.plants[this.at(x, z)][plant];
  }

  /** How many times longer the straight way from (ax, az) to (bx, bz) takes than on plain litter. */
  slowness(ax: number, az: number, bx: number, bz: number): number {
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / WAY_STEP_MM));
    let sum = 0;
    for (let s = 0; s < steps; s++) {
      const t = (s + 0.5) / steps;
      sum += 1 / this.paceAt(ax + (bx - ax) * t, az + (bz - az) * t);
    }
    return sum / steps;
  }

  /** Field `k` at (x, z), between its four nearest points. */
  #read(k: number, x: number, z: number): number {
    const field = this.#fields[k];
    if (!field) return 0;
    const last = this.#side - 1;
    const u = Math.max(0, Math.min(last, (x + this.#halfMm) / CELL_MM));
    const v = Math.max(0, Math.min(last, (z + this.#halfMm) / CELL_MM));
    const i = Math.min(last - 1, Math.floor(u));
    const j = Math.min(last - 1, Math.floor(v));
    const o = j * this.#side + i;
    const near = mix(field[o] ?? 0, field[o + 1] ?? 0, u - i);
    const far = mix(field[o + this.#side] ?? 0, field[o + this.#side + 1] ?? 0, u - i);
    return mix(near, far, v - j);
  }
}

/** Smooth random blotches, 0 … 1: two layers of value noise. */
function blotches(x: number, z: number, seed: number): number {
  return 0.7 * valueNoise(x, z, seed) + 0.3 * valueNoise(x * 2.7, z * 2.7, seed + 7);
}

function valueNoise(x: number, z: number, seed: number): number {
  const i = Math.floor(x);
  const j = Math.floor(z);
  const u = smooth(x - i);
  const v = smooth(z - j);
  return mix(
    mix(lattice(i, j, seed), lattice(i + 1, j, seed), u),
    mix(lattice(i, j + 1, seed), lattice(i + 1, j + 1, seed), u),
    v,
  );
}

function lattice(i: number, j: number, seed: number): number {
  const word = Math.imul(i, 0x1f123bb5) ^ Math.imul(j, 0x5f356495) ^ Math.imul(seed, 0x6c8e9cf5);
  return mix32(word >>> 0) / 0x1_0000_0000;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
