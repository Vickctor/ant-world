import { drawRng } from '../core/drawRng';
import { hashString } from '../core/hash';
import type { Rng } from '../core/Rng';
import { MS_PER_MINUTE } from '../core/units';
import type { ExploredBand } from '../world/ExploredBand';
import type { ForestArea } from '../world/ForestAreas';
import type { ForestRegions } from '../world/ForestRegions';
import type { SurfaceNav } from '../world/SurfaceNav';
import type { PreyVisit } from './Prey';
import { PREY_KINDS, type PreyBalance, type PreyKind } from './PreyBalance';

/**
 * Prey ids: a slot's index times this; the debug panel's take the slot's spare ones, the spider
 * its last (MS-11).
 */
export const PREY_IDS_PER_SLOT = 16;
/** The 20 m forest's insect of a slot takes the id before the spider's (M7-02c2c1). */
export const FAR_PREY_PLACE = PREY_IDS_PER_SLOT - 2;
/** Those round the nest take the ids before that, at most this many a slot (M8-13). */
export const MAX_NEAR_PREY = 4;
export const NEAR_PREY_PLACE = FAR_PREY_PLACE - MAX_NEAR_PREY;

/** Whether insect `id` is one of those round the nest (M8-13). */
export function isNearPrey(id: number): boolean {
  const place = id % PREY_IDS_PER_SLOT;
  return place >= NEAR_PREY_PLACE && place < FAR_PREY_PLACE;
}

/** Where the 20 m forest's insects come (M7-02c2c1): the band, and its coarse cells. */
export interface FarPreyGround {
  readonly band: ExploredBand;
  readonly cells: {
    nearestWalkable(x: number, z: number, radius: number): number;
    centreOf(cell: number): { readonly x: number; readonly z: number };
  };
}

/** The forest's areas (M7-04), as the visits need them. */
export interface PreyAreas {
  at(x: number, z: number): ForestArea;
}

const SALT = hashString('prey-slot');
const NEAR_SALT = hashString('near-prey-slot');
const FAR_SALT = hashString('far-prey-slot');
const RARE_SALT = hashString('rare-prey-slot');
const AREA_SALT = hashString('area-prey');
const FAR_RARE_SALT = hashString('far-rare-prey-slot');
/** How far (coarse cells) round a spot in the band a free cell may be. */
const FAR_SEARCH_CELLS = 2;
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
  readonly #far: FarPreyGround | null;
  readonly #areas: PreyAreas | null;

  constructor(
    seed: number,
    ground: SurfaceNav,
    halfMm: number,
    balance: PreyBalance,
    far: FarPreyGround | null = null,
    areas: PreyAreas | null = null,
  ) {
    const { perSlot } = balance.near;
    if (!Number.isInteger(perSlot) || perSlot < 0 || perSlot > MAX_NEAR_PREY) {
      throw new RangeError(`Bad number of insects round the nest: ${perSlot}`);
    }
    this.#seed = seed >>> 0;
    this.#ground = ground;
    this.#halfMm = halfMm;
    this.#balance = balance;
    this.#far = far;
    this.#areas = areas;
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
    const rng = drawRng(SALT, this.#seed, slot);
    const usual = this.#pickKind(rng);
    const rare = this.#rare(slot, RARE_SALT, this.#balance.rare.chance);
    const arrivesAt = wholeMinute(slot * slotMs + rng.float() * slotMs);
    const visit = this.#visit(slot * PREY_IDS_PER_SLOT, rare ?? usual, arrivesAt, plants, rng);
    return rare ? visit : this.#ofArea(visit, this.#ground.centreOf(visit.entryCell));
  }

  /**
   * The insects slot `slot` brings round the nest besides its own (M8-13, ADR-0157): each from a
   * stream of its own, so the others stay as they were. They come with the slot's own insect
   * (`arrivesAt`), only of the usual kinds, and never a ladybird larva: the aphids lose no more.
   */
  drawNear(slot: number, arrivesAt: number): PreyVisit[] {
    const { kinds, near } = this.#balance;
    const visits: PreyVisit[] = [];
    for (let k = 0; k < near.perSlot; k++) {
      const id = slot * PREY_IDS_PER_SLOT + NEAR_PREY_PLACE + k;
      const rng = drawRng(NEAR_SALT, this.#seed, id);
      const kind = pick(rng, (one) => (one === 'larva' ? 0 : kinds[one].weight)) ?? 'caterpillar';
      const visit = this.#visit(id, kind, arrivesAt, [], rng, near.reachMm);
      visits.push(this.#ofArea(visit, this.#ground.centreOf(visit.entryCell)));
    }
    return visits;
  }

  /**
   * The 20 m forest's insect of slot `slot` (M7-02c2c1, ADR-0099), or null: from a stream of its
   * own, in the band round the regions the ants know, the more often the more of them; it comes
   * with the slot's own insect (`arrivesAt`), and in and out by coarse cells.
   */
  drawFar(slot: number, regions: ForestRegions | null, arrivesAt: number): PreyVisit | null {
    const far = this.#far;
    const strength = far ? far.band.strength(regions) : 0;
    if (!far || !regions || strength <= 0) return null;
    const rng = drawRng(FAR_SALT, this.#seed, slot);
    if (!rng.chance(far.band.chance * strength)) return null;
    const usual = this.#pickKind(rng);
    const rare = this.#rare(slot, FAR_RARE_SALT, this.#balance.rare.farChance);
    const kind = rare ?? usual;
    const [shortest, longest] = this.#balance.kinds[kind].stayMs ?? this.#balance.stayMs;
    const leavesAt = wholeMinute(arrivesAt + shortest + (longest - shortest) * rng.float());
    const entryCell = this.#farCell(rng, regions);
    const exitCell = this.#farCell(rng, regions);
    if (entryCell < 0 || exitCell < 0) return null;
    const id = slot * PREY_IDS_PER_SLOT + FAR_PREY_PLACE;
    const visit = { id, kind, arrivesAt, leavesAt, entryCell, exitCell, plant: -1 };
    return rare ? visit : this.#ofArea(visit, far.cells.centreOf(entryCell));
  }

  /**
   * `visit` with the insect of the forest's area it comes in at (M7-04), from a draw of its own:
   * on the plain litter it stays. A larva goes to the aphids from anywhere, so it stays too, and
   * no area makes one of another insect: the aphids lose no more to them than they did.
   */
  #ofArea(visit: PreyVisit, at: { readonly x: number; readonly z: number }): PreyVisit {
    const area = this.#areas?.at(at.x, at.z) ?? 'plain';
    const shares = this.#balance.areas?.[area];
    if (area === 'plain' || !shares || visit.kind === 'larva') return visit;
    const { kinds } = this.#balance;
    const rng = drawRng(AREA_SALT, this.#seed, visit.id);
    const kind = pick(rng, (k) => (k === 'larva' ? 0 : kinds[k].weight * (shares[k] ?? 1)));
    return kind ? { ...visit, kind } : visit;
  }

  /** A free coarse cell in the band, or −1. */
  #farCell(rng: Rng, regions: ForestRegions): number {
    const far = this.#far;
    const spot = far?.band.spot(rng, regions);
    return far && spot ? far.cells.nearestWalkable(spot.x, spot.z, FAR_SEARCH_CELLS) : -1;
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
    const rng = drawRng(SALT, this.#seed, id);
    const fromMm = withinMm < this.#halfMm ? this.#balance.ground.debugFromMm : undefined;
    return this.#visit(id, kind, wholeMinute(worldMs), plants, rng, withinMm, fromMm);
  }

  /** As `call`, but it turns up `fromMm` beyond `place`, seen from the middle (M5-03b). */
  callNear(
    id: number,
    kind: PreyKind,
    worldMs: number,
    place: { readonly x: number; readonly z: number },
    fromMm: number,
  ): PreyVisit {
    const visit = this.call(id, kind, worldMs, []);
    const farther = 1 + fromMm / Math.max(1, Math.hypot(place.x, place.z));
    const cell = this.#ground.nearestWalkable(
      place.x * farther,
      place.z * farther,
      PLACE_SEARCH_CELLS,
    );
    return cell < 0 ? visit : { ...visit, entryCell: cell };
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
    return pick(rng, (kind) => kinds[kind].weight) ?? 'caterpillar';
  }

  /**
   * The rare insect that comes in slot `slot` instead of its usual one (M5-05b), or null: from a
   * stream of its own, so the other slots' insects are the same as without it.
   */
  #rare(slot: number, salt: number, chance: number): PreyKind | null {
    const { weights } = this.#balance.rare;
    const rng = drawRng(salt, this.#seed, slot);
    return rng.chance(chance) ? pick(rng, (kind) => weights[kind] ?? 0) : null;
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

/** One of the kinds, by weight; null when none has any. */
function pick(rng: Rng, weightOf: (kind: PreyKind) => number): PreyKind | null {
  let total = 0;
  for (const kind of PREY_KINDS) total += weightOf(kind);
  let roll = rng.float() * total;
  for (const kind of PREY_KINDS) {
    roll -= weightOf(kind);
    if (roll < 0) return kind;
  }
  return null;
}

function wholeMinute(ms: number): number {
  return Math.floor(ms / MS_PER_MINUTE) * MS_PER_MINUTE;
}
