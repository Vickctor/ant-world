import type { Rng } from '../core/Rng';
import type { SimState } from '../sim/SimState';
import type { Spot } from '../squad/AntsAt';
import { alongWay, type Way } from '../web/WebRoutes';
import type { AmbushWatch } from './Ambush';

/** Tries to find a place; from half of them on, any fit place round the nest will do. */
const ATTEMPTS = 400;

/** Where one that lies in wait settles; draws from the visit's own `rng`. */
export interface LurkPlaces {
  find(state: SimState, watch: AmbushWatch, rng: Rng): Spot | null;
}

/** How near the ants' ways and the nest one settles (mm). */
export interface WaysideBalance {
  /** Beside a way: where along it (0 … 1), and how far from its middle. */
  readonly along: readonly [number, number];
  readonly asideMm: readonly [number, number];
  /** How far from the nest with no way to settle at. */
  readonly roundMm: readonly [number, number];
  /** It keeps so far from the entrance, and from the others that lie in wait. */
  readonly clear: { readonly entranceMm: number; readonly pitMm: number };
}

export interface WaysideParts {
  readonly routes: { ways(state: SimState): readonly Way[] };
  /** Whether there is room for it at (x, z), on ground it likes. */
  readonly isFit: (x: number, z: number) => boolean;
  readonly entrance: Spot;
  readonly balance: WaysideBalance;
}

/** Beside a way the ants use, or else on fit ground round the nest (MV-04). */
export class WaysidePlaces implements LurkPlaces {
  readonly #parts: WaysideParts;

  constructor(parts: WaysideParts) {
    this.#parts = parts;
  }

  find(state: SimState, watch: AmbushWatch, rng: Rng): Spot | null {
    const { routes, isFit, entrance, balance } = this.#parts;
    const { entranceMm, pitMm } = balance.clear;
    const ways = routes.ways(state);
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const byWay = ways.length > 0 && attempt < ATTEMPTS / 2;
      const spot = byWay ? this.#beside(ways, rng) : this.#round(rng);
      if (Math.hypot(spot.x - entrance.x, spot.z - entrance.z) < entranceMm) continue;
      if (watch.list.some(({ x, z }) => Math.hypot(spot.x - x, spot.z - z) < pitMm)) continue;
      if (isFit(spot.x, spot.z)) return spot;
    }
    return null;
  }

  #beside(ways: readonly Way[], rng: Rng): Spot {
    const { along, asideMm } = this.#parts.balance;
    const way = ways[Math.floor(rng.float() * ways.length)] ?? [];
    const { x, z } = alongWay(way, between(along, rng.float()));
    const turn = rng.float() * 2 * Math.PI;
    const aside = between(asideMm, rng.float());
    return { x: x + Math.cos(turn) * aside, z: z + Math.sin(turn) * aside };
  }

  #round(rng: Rng): Spot {
    const { entrance, balance } = this.#parts;
    const turn = rng.float() * 2 * Math.PI;
    const out = between(balance.roundMm, rng.float());
    return { x: entrance.x + Math.cos(turn) * out, z: entrance.z + Math.sin(turn) * out };
  }
}

/** One of the places it always chooses from, such as the stones the sun warms (MV-05). */
export class SeatPlaces implements LurkPlaces {
  readonly #seats: readonly Spot[];

  constructor(seats: readonly Spot[]) {
    this.#seats = seats;
  }

  find(_state: SimState, watch: AmbushWatch, rng: Rng): Spot | null {
    const free = this.#seats.filter(
      (seat) => !watch.list.some(({ x, z }) => x === seat.x && z === seat.z),
    );
    return free[Math.floor(rng.float() * free.length)] ?? null;
  }
}

export function between([from, to]: readonly [number, number], share: number): number {
  return from + (to - from) * share;
}
