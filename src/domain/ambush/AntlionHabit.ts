import type { Weather } from '../climate/Weather';
import { drawRng } from '../core/drawRng';
import { hashString } from '../core/hash';
import type { SeededRng } from '../core/SeededRng';
import { MS_PER_HOUR } from '../core/units';
import type { SimState } from '../sim/SimState';
import type { Spot } from '../squad/AntsAt';
import { isWeak } from '../story/storyDraws';
import type { SeasonOf } from '../time/Season';
import { alongWay, type Way } from '../web/WebRoutes';
import type { AmbushWatch, SavedAmbush } from './Ambush';
import type { AmbushHabit, StrikeBalance } from './AmbushHabit';

const PLACE_SALT = hashString('antlion-place');
const GAP_SALT = hashString('antlion-gap');
/** Places tried when one digs in; from half of them on, any dry place round the nest will do. */
const ATTEMPTS = 400;

/** The antlion's numbers (content/balance/ambush.ts); times are the garden's, distances mm. */
export interface AntlionBalance {
  readonly strike: StrikeBalance;
  readonly minWorkers: number;
  readonly most: number;
  /** The first digs in so long after the colony is big enough; the next ones so long after it. */
  readonly firstMs: readonly [number, number];
  readonly gapMs: readonly [number, number];
  /** With no fit place, or in the rain, it looks again after this. */
  readonly againMs: number;
  /** It moves on after so long. */
  readonly staysMs: number;
  /** The pit takes this long to dig, and as long again after every rain. */
  readonly digMs: number;
  /** It digs near the ants' way: where along it, and how far from its middle. */
  readonly along: readonly [number, number];
  readonly asideMm: readonly [number, number];
  /** How far from the nest it digs with no way to dig at. */
  readonly roundMm: readonly [number, number];
  /** It keeps so far from the entrance, and from the others' pits. */
  readonly clear: { readonly entranceMm: number; readonly pitMm: number };
}

export interface AntlionParts {
  readonly seed: number;
  readonly seasons: SeasonOf;
  readonly routes: { ways(state: SimState): readonly Way[] };
  /** Whether the soil is bare, dry and loose at (x, z), with room for a pit. */
  readonly isLoose: (x: number, z: number) => boolean;
  readonly entrance: Spot;
  readonly balance: AntlionBalance;
}

/**
 * The antlion (MV-04, ADR-0175): the larva of a lacewing-like insect digs a funnel into dry, loose
 * sand, and waits at its bottom for the ants that slip in. Rain spoils its pit, and it digs anew
 * once the soil has dried; in winter it lies deep in the ground.
 */
export class AntlionHabit implements AmbushHabit {
  readonly kind = 'antlion';
  readonly strike: StrikeBalance;
  readonly #parts: AntlionParts;

  constructor(parts: AntlionParts) {
    this.#parts = parts;
    this.strike = parts.balance.strike;
  }

  isDue(state: SimState, watch: AmbushWatch): boolean {
    const { balance, seasons } = this.#parts;
    const { colony, clock } = state;
    const now = clock.worldMs;
    if (!colony || colony.workers < balance.minWorkers) return false;
    watch.nextAt.antlion ??= now + this.#gap(watch.nextId, balance.firstMs);
    if (now < watch.nextAt.antlion) return false;
    const pits = watch.list.filter(({ kind }) => kind === this.kind).length;
    const fit = seasons.seasonAt(now) !== 'winter' && !isWeak(colony, balance.minWorkers);
    const dry = state.weather?.kind !== 'rain';
    // Overwritten by `come` where it does find a place.
    watch.nextAt.antlion = now + balance.againMs;
    return fit && dry && pits < balance.most;
  }

  come(state: SimState, watch: AmbushWatch): Omit<SavedAmbush, 'id'> | null {
    const { balance } = this.#parts;
    const spot = this.#place(state, watch);
    if (!spot) return null;
    const now = state.clock.worldMs;
    watch.nextAt.antlion = now + this.#gap(watch.nextId, balance.gapMs);
    return {
      ...{ kind: this.kind, x: spot.x, z: spot.z, since: now, until: now + balance.staysMs },
      ...{ readyAt: now, brokenUntil: now + balance.digMs, tries: 0, caught: 0, known: false },
    };
  }

  hasToGo({ clock }: SimState): boolean {
    return this.#parts.seasons.seasonAt(clock.worldMs) === 'winter';
  }

  brokenUntil({ weather, clock }: SimState, ambush: SavedAmbush, from: number): number {
    const wetTo = weather ? lastRain(weather, from, clock.worldMs) : null;
    if (wetTo === null) return ambush.brokenUntil;
    return Math.max(ambush.brokenUntil, wetTo + this.#parts.balance.digMs);
  }

  #gap(id: number, [from, to]: readonly [number, number]): number {
    return from + (to - from) * drawRng(GAP_SALT, this.#parts.seed, id).float();
  }

  /** Beside a way the ants use, or else in dry soil round the nest; null where there is none. */
  #place(state: SimState, watch: AmbushWatch): Spot | null {
    const { seed, routes, isLoose, entrance, balance } = this.#parts;
    const rng = drawRng(PLACE_SALT, seed, watch.nextId);
    const ways = routes.ways(state);
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const byWay = ways.length > 0 && attempt < ATTEMPTS / 2;
      const spot = byWay ? this.#beside(ways, rng) : this.#round(rng);
      const { entranceMm, pitMm } = balance.clear;
      if (Math.hypot(spot.x - entrance.x, spot.z - entrance.z) < entranceMm) continue;
      if (watch.list.some(({ x, z }) => Math.hypot(spot.x - x, spot.z - z) < pitMm)) continue;
      if (isLoose(spot.x, spot.z)) return spot;
    }
    return null;
  }

  #beside(ways: readonly Way[], rng: SeededRng): Spot {
    const { along, asideMm } = this.#parts.balance;
    const way = ways[Math.floor(rng.float() * ways.length)] ?? [];
    const { x, z } = alongWay(way, between(along, rng.float()));
    const turn = rng.float() * 2 * Math.PI;
    const aside = between(asideMm, rng.float());
    return { x: x + Math.cos(turn) * aside, z: z + Math.sin(turn) * aside };
  }

  #round(rng: SeededRng): Spot {
    const { entrance, balance } = this.#parts;
    const turn = rng.float() * 2 * Math.PI;
    const out = between(balance.roundMm, rng.float());
    return { x: entrance.x + Math.cos(turn) * out, z: entrance.z + Math.sin(turn) * out };
  }
}

function between([from, to]: readonly [number, number], share: number): number {
  return from + (to - from) * share;
}

/** Up to when it rained last between the two garden times, or null where it did not. */
function lastRain(weather: Weather, from: number, to: number): number | null {
  if (weather.kind === 'rain') return to;
  const first = Math.floor(from / MS_PER_HOUR);
  for (let hour = Math.floor(to / MS_PER_HOUR); hour >= first; hour--) {
    if (weather.kindIn(hour) === 'rain') return Math.min(to, (hour + 1) * MS_PER_HOUR);
  }
  return null;
}
