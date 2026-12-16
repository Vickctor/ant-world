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

const FRESH: PreyMood = { errand: 'roam', startledUntil: 0, restUntil: 0, turns: 0 };

/** One living insect of the garden (MS-08). Where it stands is the herd's (`PreyHerd`). */
export class Prey implements PreyVisit {
  readonly id: number;
  readonly kind: PreyKind;
  readonly arrivesAt: number;
  readonly leavesAt: number;
  readonly entryCell: number;
  readonly exitCell: number;
  readonly plant: number;
  errand: PreyErrand;
  startledUntil: number;
  restUntil: number;
  turns: number;
  /** Its place in the herd's movement arrays; −1 until it has one. */
  slot = -1;
  /** Whether it walked in the last step (for its animation). */
  walking = false;
  /** Whether it stands at the aphids, eating. */
  eating = false;

  constructor(visit: PreyVisit, mood: PreyMood = FRESH) {
    this.id = visit.id;
    this.kind = visit.kind;
    this.arrivesAt = visit.arrivesAt;
    this.leavesAt = visit.leavesAt;
    this.entryCell = visit.entryCell;
    this.exitCell = visit.exitCell;
    this.plant = visit.plant;
    this.errand = mood.errand;
    this.startledUntil = mood.startledUntil;
    this.restUntil = mood.restUntil;
    this.turns = mood.turns;
  }

  data(): PreyVisit & PreyMood {
    return {
      ...{ id: this.id, kind: this.kind, arrivesAt: this.arrivesAt, leavesAt: this.leavesAt },
      ...{ entryCell: this.entryCell, exitCell: this.exitCell, plant: this.plant },
      ...{ errand: this.errand, turns: this.turns },
      ...{ startledUntil: this.startledUntil, restUntil: this.restUntil },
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
      .uint32(this.turns);
  }
}
