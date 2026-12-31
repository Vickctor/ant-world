import type { WeatherKind } from '../climate/Weather';
import { drawRng } from '../core/drawRng';
import { fnvWord, hashString } from '../core/hash';
import { MS_PER_HOUR } from '../core/units';
import type { SimState } from '../sim/SimState';
import type { GardenDays } from '../spider/SpiderSystem';
import { isWeak } from '../story/storyDraws';
import type { AirOf, Season, SeasonOf } from '../time/Season';
import type { AmbushKind, AmbushWatch, SavedAmbush } from './Ambush';
import type { AmbushHabit, StrikeBalance } from './AmbushHabit';
import { between, type LurkPlaces } from './LurkPlaces';

const COMES_SALT = hashString('sitter-comes');
const PLACE_SALT = hashString('sitter-place');

/** An animal that sits still by the ants for a while (content/balance/bigAnimals.ts). */
export interface SitterBalance {
  readonly strike: StrikeBalance;
  readonly minWorkers: number;
  /** Every slot of the garden's time may bring one with this chance, if all below is right. */
  readonly slotMs: number;
  readonly chance: number;
  /** The minutes of the day it comes in; past midnight where the second is the smaller. */
  readonly hoursMin: readonly [number, number];
  readonly seasons: readonly Season[];
  /** It comes in these weathers, and leaves when another sets in. */
  readonly weather: readonly WeatherKind[];
  /** It comes only after rain in the last so many hours; null: never mind. */
  readonly dampHours: number | null;
  /** The air is at least this warm (°C). */
  readonly minC: number;
  readonly staysMs: readonly [number, number];
  /** It sits still so long before it first strikes: the player's time to act. */
  readonly graceMs: number;
}

export interface SitterParts {
  readonly seed: number;
  readonly days: GardenDays;
  readonly seasons: SeasonOf & AirOf;
  readonly places: LurkPlaces;
  readonly balance: SitterBalance;
}

/**
 * A big animal that comes, sits still and snaps at the ants that pass (MV-05, ADR-0176): the toad
 * on damp evenings, the lizard on its stone on sunny mornings. Everybody sees it come; nobody can
 * drive it off, but it does not stay long.
 */
export class SitterHabit implements AmbushHabit {
  readonly kind: AmbushKind;
  readonly strike: StrikeBalance;
  readonly #parts: SitterParts;

  constructor(kind: AmbushKind, parts: SitterParts) {
    this.kind = kind;
    this.#parts = parts;
    this.strike = parts.balance.strike;
  }

  isDue(state: SimState, watch: AmbushWatch): boolean {
    const { seed, balance } = this.#parts;
    const { slotMs, chance, minWorkers } = balance;
    const { colony, clock } = state;
    const slot = Math.floor(clock.worldMs / slotMs);
    const next = watch.nextAt[this.kind] ?? (slot + 1) * slotMs;
    watch.nextAt[this.kind] = next;
    if (clock.worldMs < next) return false;
    watch.nextAt[this.kind] = (slot + 1) * slotMs;
    if (!drawRng(COMES_SALT, fnvWord(seed, hashString(this.kind)), slot).chance(chance)) {
      return false;
    }
    if (!colony || colony.workers < minWorkers || isWeak(colony, minWorkers)) return false;
    return !watch.list.some(({ kind }) => kind === this.kind) && this.#likes(state);
  }

  come(state: SimState, watch: AmbushWatch): Omit<SavedAmbush, 'id'> | null {
    const { seed, places, balance } = this.#parts;
    const rng = drawRng(PLACE_SALT, fnvWord(seed, hashString(this.kind)), watch.nextId);
    const stays = between(balance.staysMs, rng.float());
    const spot = places.find(state, watch, rng);
    if (!spot) return null;
    const now = state.clock.worldMs;
    return {
      ...{ kind: this.kind, x: spot.x, z: spot.z, since: now, until: now + stays },
      ...{ readyAt: now + balance.graceMs, brokenUntil: now, tries: 0, caught: 0, known: true },
    };
  }

  hasToGo({ weather, clock }: SimState): boolean {
    const { seasons, balance } = this.#parts;
    if (weather && !balance.weather.includes(weather.kind)) return true;
    return !balance.seasons.includes(seasons.seasonAt(clock.worldMs));
  }

  brokenUntil(_state: SimState, ambush: SavedAmbush): number {
    return ambush.brokenUntil;
  }

  /** Whether the hour, the season and the weather are its own. */
  #likes({ weather, clock }: SimState): boolean {
    const { days, seasons, balance } = this.#parts;
    const now = clock.worldMs;
    const minute = days.minuteOfDay(now);
    const [from, to] = balance.hoursMin;
    const inHours = from <= to ? minute >= from && minute < to : minute >= from || minute < to;
    if (!inHours || !balance.seasons.includes(seasons.seasonAt(now))) return false;
    if (!weather) return false;
    if (!balance.weather.includes(weather.kind)) return false;
    if (seasons.airAt(now, weather.kind) < balance.minC) return false;
    if (balance.dampHours === null) return true;
    const hour = Math.floor(now / MS_PER_HOUR);
    for (let back = 0; back <= balance.dampHours; back++) {
      if (weather.kindIn(hour - back) === 'rain') return true;
    }
    return false;
  }
}
