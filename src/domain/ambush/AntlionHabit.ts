import type { Weather } from '../climate/Weather';
import { drawRng } from '../core/drawRng';
import { hashString } from '../core/hash';
import { MS_PER_HOUR } from '../core/units';
import type { SimState } from '../sim/SimState';
import { isWeak } from '../story/storyDraws';
import type { SeasonOf } from '../time/Season';
import type { AmbushWatch, SavedAmbush } from './Ambush';
import type { AmbushHabit, StrikeBalance } from './AmbushHabit';
import type { LurkPlaces, WaysideBalance } from './LurkPlaces';

const PLACE_SALT = hashString('antlion-place');
const GAP_SALT = hashString('antlion-gap');

/** The antlion's numbers (content/balance/ambush.ts); times are the garden's, distances mm. */
export interface AntlionBalance extends WaysideBalance {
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
}

export interface AntlionParts {
  readonly seed: number;
  readonly seasons: SeasonOf;
  /** Where the soil is bare, dry and loose, with room for a pit. */
  readonly places: LurkPlaces;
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
    const { balance, places, seed } = this.#parts;
    const spot = places.find(state, watch, drawRng(PLACE_SALT, seed, watch.nextId));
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
