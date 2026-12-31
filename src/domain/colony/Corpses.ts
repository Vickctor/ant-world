import type { Hashable, StateHasher } from '../core/StateHasher';
import { REGION_NEST } from '../world/Region';
import { CASTES, type Caste } from './Ant';

export const DEATH_CAUSES = [
  'age',
  'hunger',
  'thirst',
  'fight',
  'spider',
  'flood',
  'wild',
  'bird',
  'antlion',
  'toad',
  'lizard',
] as const;
/**
 * What an ant died of (M2-03, ADR-0035); in a fight with an insect since MS-09, caught by a
 * spider since MS-11, drowned in a cloudburst since M5-03a,
 * picked up by a bird since MV-02, slipped into an antlion's pit since MV-04, snapped up by a toad or a
 * lizard since MV-05.
 */
export type DeathCause = (typeof DEATH_CAUSES)[number];

/** Floats of a body's pose: position (mm, region space) and orientation quaternion. */
export const CORPSE_POSE_FLOATS = 7;
/** A body nobody has put anywhere yet: the work lays it where its ant stood. */
export const UNPLACED = -1;

/** A dead ant's body as the save holds it (schema 14). */
export interface CorpseData {
  /** The ant's id: ids are never reused. */
  readonly id: number;
  readonly caste: Caste;
  /** What it weighs on the cleanliness meter and on the midden (mg). */
  readonly massMg: number;
  /** Biological time of death (ms). */
  readonly diedAt: number;
  /** The navigation region and cell it lies in; `UNPLACED` before the work laid it down. */
  readonly region: number;
  readonly cell: number;
  readonly pose: readonly number[];
}

/**
 * The colony's dead (M2-03, ADR-0035): a body lies where its ant died until a cleaner carries
 * it out of the nest, or, in the garden, until it is gone. The rules add a body without a
 * place; the work puts it where the ant stood (`place`).
 */
export class Corpses implements Hashable {
  readonly #items: CorpseData[] = [];
  #version = 0;

  constructor(saved: readonly CorpseData[] = []) {
    for (const corpse of saved) {
      check(corpse);
      if (this.byId(corpse.id)) throw new RangeError(`Body ${corpse.id} lies twice`);
      this.#items.push({ ...corpse, pose: [...corpse.pose] });
    }
  }

  get items(): readonly CorpseData[] {
    return this.#items;
  }

  /** Grows with every change (the view looks again then). */
  get version(): number {
    return this.#version;
  }

  /** The mass of the bodies in the nest (mg): what they weigh on its cleanliness. */
  get nestMg(): number {
    let sum = 0;
    for (const corpse of this.#items) {
      if (corpse.region === REGION_NEST) sum += corpse.massMg;
    }
    return sum;
  }

  /** How many bodies lie in the nest. */
  get inNest(): number {
    let n = 0;
    for (const corpse of this.#items) {
      if (corpse.region === REGION_NEST) n++;
    }
    return n;
  }

  byId(id: number): CorpseData | null {
    for (const corpse of this.#items) {
      if (corpse.id === id) return corpse;
    }
    return null;
  }

  /** A body without a place yet. */
  add(id: number, caste: Caste, massMg: number, diedAt: number): void {
    const corpse: CorpseData = {
      id,
      caste,
      massMg,
      diedAt,
      region: UNPLACED,
      cell: UNPLACED,
      pose: new Array<number>(CORPSE_POSE_FLOATS).fill(0),
    };
    check(corpse);
    if (this.byId(id)) throw new RangeError(`Body ${id} lies twice`);
    this.#items.push(corpse);
    this.#version++;
  }

  /** Lays body `id` down: `pose[offset…]` holds its position and orientation. */
  place(id: number, region: number, cell: number, pose: ArrayLike<number>, offset = 0): void {
    const at = this.#items.findIndex((corpse) => corpse.id === id);
    const corpse = this.#items[at];
    if (!corpse) throw new RangeError(`No body ${id}`);
    const copy: number[] = [];
    for (let k = 0; k < CORPSE_POSE_FLOATS; k++) copy.push(pose[offset + k] ?? 0);
    this.#items[at] = { ...corpse, region, cell, pose: copy };
    this.#version++;
  }

  /** Takes body `id` away (carried off, or gone); returns it, or null. */
  remove(id: number): CorpseData | null {
    const at = this.#items.findIndex((corpse) => corpse.id === id);
    if (at < 0) return null;
    const [corpse] = this.#items.splice(at, 1);
    this.#version++;
    return corpse ?? null;
  }

  data(): CorpseData[] {
    return this.#items.map((corpse) => ({ ...corpse, pose: [...corpse.pose] }));
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.#items.length);
    for (const corpse of this.#items) {
      hasher
        .uint32(corpse.id)
        .uint32(CASTES.indexOf(corpse.caste))
        .float64(corpse.massMg)
        .float64(corpse.diedAt)
        .float64(corpse.region)
        .float64(corpse.cell);
      for (const value of corpse.pose) hasher.float64(value);
    }
  }
}

function check(corpse: CorpseData): void {
  if (!Number.isInteger(corpse.id) || corpse.id < 1) throw new RangeError(`Bad body ${corpse.id}`);
  if (!(corpse.massMg >= 0)) throw new RangeError(`Bad body mass ${corpse.massMg}`);
  if (!Number.isFinite(corpse.diedAt)) throw new RangeError(`Bad time of death ${corpse.diedAt}`);
  if (corpse.pose.length !== CORPSE_POSE_FLOATS) {
    throw new RangeError(`A body's pose has ${CORPSE_POSE_FLOATS} numbers`);
  }
}
