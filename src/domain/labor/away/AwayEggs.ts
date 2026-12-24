import { type AphidEggMove, eggWay } from '../../world/AphidEggMove';
import type { AwayStep } from './AwayStep';

/**
 * The aphids' eggs carried while the colony is away (M10-01): the share of a plant's tenders'
 * time that goes into it, a trip an egg, through the same `AphidEggMove` as the walking ants;
 * what is less than a whole trip waits for the next step.
 */
export class AwayEggs {
  readonly #move: AphidEggMove;
  readonly #share: number;
  /** The part of a trip done at each plant; kept between absences, so short ones add up. */
  readonly #owed: Float64Array;

  constructor(move: AphidEggMove, share: number, plants: number) {
    this.#move = move;
    this.#share = share;
    this.#owed = new Float64Array(plants);
  }

  /** `busy` tenders at plant `plant`, whose trips there and back take `tripMs`. */
  carry(step: AwayStep, plant: number, busy: number, tripMs: number): void {
    const way = eggWay(step.season);
    const herd = step.aphids?.byPlant(plant) ?? null;
    if (way === null || this.#move.wanted(herd, way) < 1) {
      this.#owed[plant] = 0;
      return;
    }
    let owed = (this.#owed[plant] ?? 0) + (busy * step.dtMs * this.#share) / tripMs;
    const { projects } = step.colony;
    while (owed >= 1 && this.#move.carry(step.aphids, plant, way, projects, step.events)) owed -= 1;
    this.#owed[plant] = this.#move.wanted(herd, way) < 1 ? 0 : owed;
  }
}
