import { FNV_START, fnvWord, hashString, mix32 } from '../core/hash';
import type { Rng } from '../core/Rng';
import { SeededRng } from '../core/SeededRng';
import type { SurfaceNav } from '../world/SurfaceNav';
import type { PreyVisit } from './Prey';
import { PREY_KINDS, type PreyBalance, type PreyKind } from './PreyBalance';

/**
 * Prey ids: a slot's index times this; the debug panel's take the slot's spare ones, the spider
 * its last (MS-11).
 */
export const PREY_IDS_PER_SLOT = 16;

const SALT = hashString('prey-slot');
const MINUTE_MS = 60_000;
/** How far (cells) from the patch's very edge the ground may be blocked. */
const EDGE_SEARCH_CELLS = 6;

/**
 * Which insect each time slot brings (MS-08, ADR-0065), like the garden's food: every slot
 * draws from its own stream, seeded from the game's seed and the slot's index, so the same ones
 * come whether the player is there or not. Moments are whole minutes of garden time, as the
 * aphids are brought up to whole minutes too.
 */
export class PreyVisits {
  readonly #seed: number;
  readonly #ground: SurfaceNav;
  readonly #halfMm: number;
  readonly #balance: PreyBalance;

  constructor(seed: number, ground: SurfaceNav, halfMm: number, balance: PreyBalance) {
    this.#seed = seed >>> 0;
    this.#ground = ground;
    this.#halfMm = halfMm;
    this.#balance = balance;
  }

  slotOf(worldMs: number): number {
    return Math.floor(worldMs / this.#balance.slotMs);
  }

  /** The visit slot `slot` brings; `plants`: those with aphids, for a ladybird larva. */
  draw(slot: number, plants: readonly number[]): PreyVisit {
    const { slotMs } = this.#balance;
    const rng = new SeededRng(mix32(fnvWord(fnvWord(FNV_START ^ SALT, this.#seed), slot)));
    const kind = this.#pickKind(rng);
    const arrivesAt = wholeMinute(slot * slotMs + rng.float() * slotMs);
    return this.#visit(slot * PREY_IDS_PER_SLOT, kind, arrivesAt, plants, rng);
  }

  /** An insect of `kind` coming in at `worldMs`: the spider's, or the debug panel's. */
  call(id: number, kind: PreyKind, worldMs: number, plants: readonly number[]): PreyVisit {
    const rng = new SeededRng(mix32(fnvWord(fnvWord(FNV_START ^ SALT, this.#seed), id)));
    return this.#visit(id, kind, wholeMinute(worldMs), plants, rng);
  }

  #visit(
    id: number,
    kind: PreyKind,
    arrivesAt: number,
    plants: readonly number[],
    rng: Rng,
  ): PreyVisit {
    const [shortest, longest] = this.#balance.kinds[kind].stayMs ?? this.#balance.stayMs;
    const stay = shortest + (longest - shortest) * rng.float();
    const entryCell = this.#edgeCell(rng);
    const exitCell = this.#edgeCell(rng);
    const pick = rng.float();
    const plant = kind === 'larva' ? (plants[Math.floor(pick * plants.length)] ?? -1) : -1;
    const leavesAt = wholeMinute(arrivesAt + stay);
    return { id, kind, arrivesAt, leavesAt, entryCell, exitCell, plant };
  }

  #pickKind(rng: Rng): PreyKind {
    const { kinds } = this.#balance;
    let total = 0;
    for (const kind of PREY_KINDS) total += kinds[kind].weight;
    let roll = rng.float() * total;
    for (const kind of PREY_KINDS) {
      roll -= kinds[kind].weight;
      if (roll < 0) return kind;
    }
    return 'caterpillar';
  }

  /** A walkable cell at the patch's edge. */
  #edgeCell(rng: Rng): number {
    const half = this.#halfMm - this.#ground.cellMm * 2;
    for (let attempt = 0; attempt < this.#balance.ground.attempts; attempt++) {
      const along = (rng.float() * 2 - 1) * half;
      const side = rng.int(4);
      const x = side === 0 ? -half : side === 1 ? half : along;
      const z = side === 2 ? -half : side === 3 ? half : along;
      const cell = this.#ground.nearestWalkable(x, z, EDGE_SEARCH_CELLS);
      if (cell >= 0) return cell;
    }
    throw new Error('The garden has no way in');
  }
}

function wholeMinute(ms: number): number {
  return Math.floor(ms / MINUTE_MS) * MINUTE_MS;
}
