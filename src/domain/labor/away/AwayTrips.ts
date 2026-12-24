import { UNSKILLED } from '../../projects/antSkills';
import type { CarryMode } from '../../world/FoodSpawner';

/** What a trip is made of (content/balance/labor.ts, colony.ts, away.ts). */
export interface TripBalance {
  /** A worker's walking speed without a load (mm/s); loaded it walks `loadedFactor` of it. */
  readonly speedMmPerS: number;
  readonly loadedFactor: number;
  /** One way through the nest, the store chamber to the entrance (mm). */
  readonly nestLegMm: number;
  /** How much longer the ants' ways are than the straight line (paths, others in the way). */
  readonly detour: number;
  /** Cutting off a bite, drinking a crop full, handing over in the store chamber (ms). */
  readonly biteMs: number;
  readonly drinkMs: number;
  readonly unloadMs: number;
  /** A round of tending aphids (ms), and how far up the plant they sit (mm). */
  readonly tendRoundMs: number;
  readonly climbMm: number;
  /** Picking a load of waste up and dropping it on the midden (ms). */
  readonly pickMs: number;
  readonly dumpMs: number;
  /** Loosening a pellet at the front, and dropping it on the mound (ms, M3-03). */
  readonly digMs: number;
  readonly dropMs: number;
  /** Taking a pellet from the mound for the earthworks, and putting it on (ms, M8-02). */
  readonly takeMs: number;
  readonly placeMs: number;
  /** How far from the entrance the pellets fall, on average (mm). */
  readonly moundMm: number;
}

/**
 * How long a round trip of each work takes while the colony is away (M2-05, ADR-0037), and
 * how long of it an ant holds its place on the job (going there and working: loaded, it has
 * freed it). Worked out from the distance, the ants' pace and the work's own times, kind by
 * kind: drinking a crop full of apple juice takes far longer than cutting off a bite of
 * biscuit, which one measured mean of the colony's trips would blur. Hunger and thirst slow
 * the walking (M2-03). The calibration (tools/calibrate.ts) holds it to the walking ants.
 *
 * The last call's hold is kept in `holdMs` (no object per call).
 */
export class AwayTrips {
  /** The part of the last trip worked out that the ant held its place. */
  holdMs = 0;
  /** What the ants are good at (M5-04b); the roster sets it before each step's trips. */
  skills = UNSKILLED;
  readonly #balance: TripBalance;

  constructor(balance: TripBalance) {
    this.#balance = balance;
  }

  /** A trip for food carried `carry`, lying `distanceMm` from the entrance; `pace` 0 … 1. */
  haulMs(carry: CarryMode, distanceMm: number, pace: number): number {
    const b = this.#balance;
    const out = this.#oneWayMs(b.nestLegMm + distanceMm * b.detour, pace, 1);
    const { biteTime, drinkTime, unloadTime } = this.skills;
    const work = carry === 'bite' ? b.biteMs * biteTime : b.drinkMs * drinkTime;
    this.holdMs = out + work;
    return (
      this.holdMs +
      this.#oneWayMs(b.nestLegMm + distanceMm * b.detour, pace, b.loadedFactor) +
      b.unloadMs * unloadTime
    );
  }

  /**
   * A trip between food and a depot `distanceMm` from it (M8-03): out, a bite, back with it. The
   * hauler holds its place while it walks to the food and cuts.
   */
  depotMs(carry: CarryMode, distanceMm: number, pace: number): number {
    const b = this.#balance;
    const { biteTime, drinkTime, unloadTime } = this.skills;
    const work = carry === 'bite' ? b.biteMs * biteTime : b.drinkMs * drinkTime;
    const way = distanceMm * b.detour;
    this.holdMs = this.#oneWayMs(way, pace, 1) + work;
    return this.holdMs + this.#oneWayMs(way, pace, b.loadedFactor) + b.unloadMs * unloadTime;
  }

  /** A trip to a plant's aphids `distanceMm` from the entrance, one round of tending. */
  tendMs(distanceMm: number, pace: number): number {
    const b = this.#balance;
    const { roundTime, unloadTime } = this.skills;
    const way = b.nestLegMm + distanceMm * b.detour + b.climbMm;
    this.holdMs = this.#oneWayMs(way, pace, 1) + b.tendRoundMs * roundTime;
    return this.holdMs + this.#oneWayMs(way, pace, b.loadedFactor) + b.unloadMs * unloadTime;
  }

  /**
   * A load out to the midden `distanceMm` from the entrance, and the walk back. The cleaner
   * holds its place while it fetches the load in the nest.
   */
  cleanMs(distanceMm: number, pace: number): number {
    const b = this.#balance;
    const way = b.nestLegMm + distanceMm * b.detour;
    this.holdMs = this.#oneWayMs(b.nestLegMm, pace, 1) + b.pickMs;
    return (
      b.pickMs + this.#oneWayMs(way, pace, b.loadedFactor) + b.dumpMs + this.#oneWayMs(way, pace, 1)
    );
  }

  /**
   * A pellet from the front `wayMm` into the nest (along its tunnels) out to the mound, and the
   * walk back (M3-03). The digger holds its place on the job the whole trip, as live.
   */
  digMs(wayMm: number, pace: number): number {
    const b = this.#balance;
    const way = wayMm + b.moundMm * b.detour;
    const digMs = b.digMs * this.skills.digTime;
    const trip =
      digMs + this.#oneWayMs(way, pace, b.loadedFactor) + b.dropMs + this.#oneWayMs(way, pace, 1);
    this.holdMs = trip;
    return trip;
  }

  /** A pellet from the mound to the works `distanceMm` away, and the walk back (M8-02). */
  buildMs(distanceMm: number, pace: number): number {
    const b = this.#balance;
    const way = distanceMm * b.detour;
    const walks = this.#oneWayMs(way, pace, b.loadedFactor) + this.#oneWayMs(way, pace, 1);
    this.holdMs = b.takeMs + walks + b.placeMs;
    return this.holdMs;
  }

  #oneWayMs(wayMm: number, pace: number, factor: number): number {
    const { walk, loaded } = this.skills;
    const skilled = walk * (factor < 1 ? loaded : 1);
    return (wayMm / (this.#balance.speedMmPerS * factor * skilled * walkPace(pace))) * 1_000;
  }
}

/** Hunger and thirst slow the ants (M2-03); a standing colony still gets somewhere. */
function walkPace(pace: number): number {
  return Math.max(0.05, Math.min(1, pace));
}
