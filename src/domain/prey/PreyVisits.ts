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
/** How far (cells) round a drawn point a free cell may be. */
const PLACE_SEARCH_CELLS = 6;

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

  /** How far from the middle the debug panel's insects come (mm): on the clearing, in view. */
  get debugReachMm(): number {
    return this.#balance.ground.debugReachMm;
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

  /**
   * An insect of `kind` coming in at `worldMs`: the spider's, or the debug panel's. `withinMm`:
   * it comes and goes no farther from the middle than that each way (the debug panel's, in
   * view on the clearing, M7-02); anywhere on the ground by default.
   */
  call(
    id: number,
    kind: PreyKind,
    worldMs: number,
    plants: readonly number[],
    withinMm = this.#halfMm,
  ): PreyVisit {
    const rng = new SeededRng(mix32(fnvWord(fnvWord(FNV_START ^ SALT, this.#seed), id)));
    const fromMm = withinMm < this.#halfMm ? this.#balance.ground.debugFromMm : undefined;
    return this.#visit(id, kind, wholeMinute(worldMs), plants, rng, withinMm, fromMm);
  }

  #visit(
    id: number,
    kind: PreyKind,
    arrivesAt: number,
    plants: readonly number[],
    rng: Rng,
    withinMm = this.#halfMm,
    fromMm = this.#balance.ground.spawnClearMm,
  ): PreyVisit {
    const [shortest, longest] = this.#balance.kinds[kind].stayMs ?? this.#balance.stayMs;
    const stay = shortest + (longest - shortest) * rng.float();
    const entryCell = this.#anyCell(rng, withinMm, fromMm);
    const exitCell = this.#anyCell(rng, withinMm, fromMm);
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

  /**
   * A walkable cell anywhere on the ground (M7-02): insects turn up from under the litter and
   * go back into it wherever they happen to be, only never right by the colony's mound.
   */
  #anyCell(rng: Rng, withinMm: number, fromMm: number): number {
    const { edgeMarginMm, attempts } = this.#balance.ground;
    const half = Math.min(withinMm, this.#halfMm - edgeMarginMm);
    for (let attempt = 0; attempt < attempts * 4; attempt++) {
      const x = (rng.float() * 2 - 1) * half;
      const z = (rng.float() * 2 - 1) * half;
      if (Math.hypot(x, z) < fromMm) continue;
      const cell = this.#ground.nearestWalkable(x, z, PLACE_SEARCH_CELLS);
      if (cell >= 0) return cell;
    }
    throw new Error('The garden has no free ground');
  }
}

function wholeMinute(ms: number): number {
  return Math.floor(ms / MINUTE_MS) * MINUTE_MS;
}
