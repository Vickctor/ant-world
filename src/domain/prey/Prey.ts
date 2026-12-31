import type { StateHasher } from '../core/StateHasher';
import type { PreyKind } from './PreyBalance';

/** On its way up a plant, or on it; on its way down again; or walking the garden freely. */
export const PREY_ERRANDS = ['roam', 'up', 'down'] as const;
export type PreyErrand = (typeof PREY_ERRANDS)[number];

/** What a slot brings: an insect, when it comes and goes and where (garden time, surface cells). */
export interface PreyVisit {
  readonly id: number;
  readonly kind: PreyKind;
  readonly arrivesAt: number;
  readonly leavesAt: number;
  readonly entryCell: number;
  readonly exitCell: number;
  /** The plant whose aphids a ladybird larva goes for; −1: none. */
  readonly plant: number;
}

/** What an insect is at, besides where it stands (`SavedPrey`). */
export interface PreyMood {
  readonly errand: PreyErrand;
  /** Motion time until which it is startled, and until which it rests. */
  readonly startledUntil: number;
  readonly restUntil: number;
  /** Decisions taken so far: each draws from its own seeded stream. */
  readonly turns: number;
}

/** How an insect stands after being hunted (MS-09, `Struggle`). */
export interface PreyShape {
  /** Its strength, 1 when whole; the ants holding it wear it down. */
  readonly vigour: number;
  /** How long it has been running lately (ms of motion time). */
  readonly tiredMs: number;
  /** Towards the next ant hurt and towards its tearing free, in mean waits. */
  readonly harm: number;
  readonly strain: number;
  /** The ants it hurt and the times it tore itself free: each next one draws its own stream. */
  readonly hurts: number;
  readonly escapes: number;
  /** It got away from the ants, and makes for the garden's edge heedless of them. */
  readonly bolting: boolean;
}

/** How the spider's hunt stands (MS-11); the other insects never catch any. */
export interface PreyMeals {
  /** The ants it has caught on this visit. */
  readonly meals: number;
  /** It eats until then, and is hungry again from then on (garden time, ms). */
  readonly mealUntil: number;
  readonly hungryAt: number;
}

export const WHOLE: PreyShape = {
  vigour: 1,
  tiredMs: 0,
  harm: 0,
  strain: 0,
  hurts: 0,
  escapes: 0,
  bolting: false,
};

const FRESH: PreyMood = { errand: 'roam', startledUntil: 0, restUntil: 0, turns: 0 };

/** One living insect of the garden (MS-08). Where it stands is the herd's (`PreyHerd`). */
export class Prey implements PreyVisit, PreyShape, PreyMeals {
  readonly id: number;
  readonly kind: PreyKind;
  readonly arrivesAt: number;
  #leavesAt: number;
  readonly entryCell: number;
  readonly exitCell: number;
  readonly plant: number;
  errand: PreyErrand;
  startledUntil: number;
  restUntil: number;
  turns: number;
  vigour: number;
  tiredMs: number;
  harm: number;
  strain: number;
  hurts: number;
  escapes: number;
  bolting: boolean;
  #meals: number;
  #mealUntil: number;
  #hungryAt: number;
  /** Ants hold it now, or a squad is setting on it (MS-09); told anew in every step. */
  held = false;
  harried = false;
  /** The ants of the squads set on it, near it now: holding it or in its way. Not saved. */
  ringed = 0;
  /** How much better the best led squad at it holds on (M10-04), this step; 1 without one. */
  lead = 1;
  /** It goes for an ant now (the spider); told anew in every step. Not saved. */
  rushing = false;
  /** The spider lies still: a bird is about (MV-02). Set anew at every step, as `rushing` is. */
  lyingLow = false;
  /** Its place in the herd's movement arrays; −1 until it has one. */
  slot = -1;
  /** Whether it walked in the last step (for its animation). */
  walking = false;
  /** Whether it stands at the aphids, eating. */
  eating = false;

  constructor(
    visit: PreyVisit,
    mood: PreyMood = FRESH,
    shape: PreyShape = WHOLE,
    meals: PreyMeals = { meals: 0, mealUntil: visit.arrivesAt, hungryAt: visit.arrivesAt },
  ) {
    this.id = visit.id;
    this.kind = visit.kind;
    this.arrivesAt = visit.arrivesAt;
    this.#leavesAt = visit.leavesAt;
    this.entryCell = visit.entryCell;
    this.exitCell = visit.exitCell;
    this.plant = visit.plant;
    this.errand = mood.errand;
    this.startledUntil = mood.startledUntil;
    this.restUntil = mood.restUntil;
    this.turns = mood.turns;
    this.vigour = shape.vigour;
    this.tiredMs = shape.tiredMs;
    this.harm = shape.harm;
    this.strain = shape.strain;
    this.hurts = shape.hurts;
    this.escapes = shape.escapes;
    this.bolting = shape.bolting;
    this.#meals = meals.meals;
    this.#mealUntil = meals.mealUntil;
    this.#hungryAt = meals.hungryAt;
  }

  get meals(): number {
    return this.#meals;
  }

  get mealUntil(): number {
    return this.#mealUntil;
  }

  get hungryAt(): number {
    return this.#hungryAt;
  }

  /** It caught an ant (MS-11): eats until `mealUntil`, hunts again from `hungryAt`. */
  caught(mealUntil: number, hungryAt: number): void {
    this.#meals++;
    this.#mealUntil = mealUntil;
    this.#hungryAt = hungryAt;
  }

  get leavesAt(): number {
    return this.#leavesAt;
  }

  /** It got away from the ants (MS-09): off to the garden's edge, gone by `at` at the latest. */
  bolt(at: number): void {
    this.bolting = true;
    this.errand = 'roam';
    this.restUntil = 0;
    this.#leavesAt = Math.min(this.#leavesAt, at);
  }

  data(): PreyVisit & PreyMood & PreyShape & PreyMeals {
    return {
      ...{ id: this.id, kind: this.kind, arrivesAt: this.arrivesAt, leavesAt: this.leavesAt },
      ...{ entryCell: this.entryCell, exitCell: this.exitCell, plant: this.plant },
      ...{ errand: this.errand, turns: this.turns },
      ...{ startledUntil: this.startledUntil, restUntil: this.restUntil },
      ...{ vigour: this.vigour, tiredMs: this.tiredMs, bolting: this.bolting },
      ...{ harm: this.harm, strain: this.strain, hurts: this.hurts, escapes: this.escapes },
      ...{ meals: this.#meals, mealUntil: this.#mealUntil, hungryAt: this.#hungryAt },
    };
  }

  hashInto(hasher: StateHasher): void {
    hasher
      .float64(this.id)
      .string(this.kind)
      .float64(this.arrivesAt)
      .float64(this.leavesAt)
      .string(this.errand)
      .float64(this.startledUntil)
      .float64(this.restUntil)
      .uint32(this.turns)
      .float64(this.vigour)
      .float64(this.tiredMs)
      .float64(this.harm)
      .float64(this.strain)
      .uint32(this.hurts)
      .uint32(this.escapes)
      .bool(this.bolting)
      .uint32(this.#meals)
      .float64(this.#mealUntil)
      .float64(this.#hungryAt);
  }
}
