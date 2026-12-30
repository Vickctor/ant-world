import { APHID_SEAT_FLOATS } from '../../world/PlantStem';
import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';
import type { PlantPlaces } from './LaborPlaces';

/**
 * Where a tender stands among the aphids (M8-19): beside one that is really there, turned
 * towards it, so its feelers reach it; not anywhere on the stalk they may fill one day.
 */
export class AphidPlaces {
  readonly #kit: BrainKit;
  readonly #pos = new Float32Array(3);

  constructor(kit: BrainKit) {
    this.#kit = kit;
  }

  /**
   * The cell by the aphid that `drawn`, a cell picked at random by the seats, stands for; the
   * drawn cell itself where no aphid sits.
   */
  beside(i: number, plant: PlantPlaces, drawn: number, ctx: BrainContext): number {
    const sitting = this.#sitting(i, plant, ctx);
    return sitting > 0 ? (plant.seatCells[drawn % sitting] ?? drawn) : drawn;
  }

  /** Turns tender `i` towards the aphid nearest to it. */
  face(i: number, ctx: BrainContext): void {
    const { agents, moves, places } = this.#kit;
    const plant = places.plants[agents.item[i] ?? -1];
    if (!plant) return;
    const { seats } = plant;
    moves.position(i, this.#pos, 0);
    let best = -1;
    let bestD = Number.POSITIVE_INFINITY;
    for (let k = this.#sitting(i, plant, ctx) - 1; k >= 0; k--) {
      const o = k * APHID_SEAT_FLOATS;
      const dx = (seats[o] ?? 0) - (this.#pos[0] ?? 0);
      const dy = (seats[o + 1] ?? 0) - (this.#pos[1] ?? 0);
      const dz = (seats[o + 2] ?? 0) - (this.#pos[2] ?? 0);
      const d = dx * dx + dy * dy + dz * dz;
      if (d >= bestD) continue;
      bestD = d;
      best = o;
    }
    if (best < 0) return;
    moves.face(i, seats[best] ?? 0, seats[best + 2] ?? 0, seats[best + 1] ?? 0);
  }

  /** How many aphids sit on the plant ant `i` tends: whole ones, as they are drawn. */
  #sitting(i: number, plant: PlantPlaces, ctx: BrainContext): number {
    const count = ctx.aphids?.byPlant(this.#kit.agents.item[i] ?? -1)?.count ?? 0;
    return Math.min(Math.floor(count), plant.seatCells.length);
  }
}
