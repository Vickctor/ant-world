import type { EventSink } from '../core/DomainEvent';
import { drawRng } from '../core/drawRng';
import { hashString } from '../core/hash';
import { MS_PER_HOUR } from '../core/units';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { NPC_PERIOD_MS } from '../sim/timing';
import type { GardenDays } from '../spider/SpiderSystem';
import { AntsAt, type Spot } from '../squad/AntsAt';
import type { SeasonOf } from '../time/Season';
import type { LadybirdWatch, SavedLadybird } from './LadybirdWatch';

const SALT = hashString('ladybird');

/** The ladybird's numbers (content/balance/ladybird.ts). */
export interface LadybirdBalance {
  readonly slotMs: number;
  readonly chance: number;
  readonly dayMin: readonly [number, number];
  readonly fewest: number;
  readonly staysMs: number;
  readonly settleMs: number;
  readonly biteMs: number;
  readonly leaves: number;
  readonly driven: { readonly strength: number; readonly nearMm: number };
}

export interface LadybirdParts {
  readonly seed: number;
  readonly days: GardenDays;
  readonly seasons: SeasonOf;
  readonly balance: LadybirdBalance;
  /** Where the garden's plants stand, by their index. */
  readonly plants: readonly Spot[];
  /** A time step longer than this is an absence's. */
  readonly awayStepMs: number;
}

/**
 * The grown ladybirds (MV-04, ADR-0175): now and then one flies to the aphids the colony tends
 * and eats them one by one, until its time is up or the guards or a squad by the plant drive it
 * off. The slots of the garden's time bring them and its bites have their own moments, so many
 * short steps and one long step take the same.
 */
export class LadybirdSystem implements SimSystem {
  readonly id = 'ladybirds';
  readonly periodMs = NPC_PERIOD_MS;
  readonly #parts: LadybirdParts;
  readonly #ants = new AntsAt();

  constructor(parts: LadybirdParts) {
    this.#parts = parts;
  }

  update({ state, events, dtSim }: SystemContext): void {
    const { ladybirds: watch, clock } = state;
    if (!watch || !state.aphids) return;
    const away = dtSim > this.#parts.awayStepMs;
    const now = clock.worldMs;
    const last = Math.floor(now / this.#parts.balance.slotMs);
    watch.slot ??= last;
    while (watch.slot < last) {
      watch.slot++;
      this.#live(state, watch, watch.slot * this.#parts.balance.slotMs, away, events);
      if (!watch.guest) this.#draw(state, watch, watch.slot, events);
    }
    this.#live(state, watch, now, away, events);
  }

  /** One comes now to the fullest plant the colony knows; false with one here, or too few aphids. */
  call(state: SimState, watch: LadybirdWatch, events: EventSink): boolean {
    if (watch.guest) return false;
    const [fullest] = this.#plants(state, this.#parts.balance.leaves + 1).sort(
      (a, b) => b.count - a.count,
    );
    if (!fullest) return false;
    this.#come(watch, fullest.plant, state.clock.worldMs, events);
    return true;
  }

  #plants({ aphids }: SimState, fewest: number) {
    return (aphids?.colonies ?? []).filter(({ known, count }) => known && count >= fewest);
  }

  /** The one that comes as slot `slot` begins, if any. */
  #draw(state: SimState, watch: LadybirdWatch, slot: number, events: EventSink): void {
    const { seed, days, seasons, balance } = this.#parts;
    const rng = drawRng(SALT, seed, slot);
    if (!rng.chance(balance.chance)) return;
    const at = slot * balance.slotMs;
    const minute = days.minuteOfDay(at);
    const [from, to] = balance.dayMin;
    if (minute < from || minute > to || seasons.seasonAt(at) === 'winter') return;
    if (state.weather?.kindIn(Math.floor(at / MS_PER_HOUR)) === 'rain') return;
    const plants = this.#plants(state, balance.fewest);
    const plant = plants[Math.floor(rng.float() * plants.length)];
    if (plant) this.#come(watch, plant.plant, at, events);
  }

  #come(watch: LadybirdWatch, plant: number, from: number, events: EventSink): void {
    const id = watch.nextId++;
    const until = from + this.#parts.balance.staysMs;
    watch.guest = { id, plant, from, until, bites: 0, eaten: 0 };
    events.emit({ type: 'LadybirdCame', id, plant });
  }

  /** What the one here does up to garden time `now`. */
  #live(
    state: SimState,
    watch: LadybirdWatch,
    now: number,
    away: boolean,
    events: EventSink,
  ): void {
    const { guest } = watch;
    if (!guest) return;
    if (this.#isDriven(state, guest, away)) {
      this.#leave(watch, guest, true, events);
      return;
    }
    const eaten = this.#eat(state, watch, guest, Math.min(now, guest.until));
    if (now >= guest.until) this.#leave(watch, eaten, false, events);
  }

  #isDriven(state: SimState, { plant }: SavedLadybird, away: boolean): boolean {
    const { plants, balance } = this.#parts;
    const foot = plants[plant];
    if (!foot) return true;
    const { strength, nearMm } = balance.driven;
    return this.#ants.strength(state, foot, nearMm, away) >= strength;
  }

  #eat(state: SimState, watch: LadybirdWatch, guest: SavedLadybird, to: number): SavedLadybird {
    const { settleMs, biteMs, leaves } = this.#parts.balance;
    const bites = Math.max(0, Math.floor((to - guest.from - settleMs) / biteMs) + 1);
    const colony = state.aphids?.byPlant(guest.plant);
    if (!colony || bites <= guest.bites) return guest;
    const most = Math.max(0, Math.floor(colony.count - leaves));
    const eaten = Math.min(most, bites - guest.bites);
    if (eaten > 0) {
      colony.give(eaten);
      state.aphids?.touch();
    }
    const fed = { ...guest, bites, eaten: guest.eaten + eaten };
    watch.guest = fed;
    return fed;
  }

  #leave(watch: LadybirdWatch, guest: SavedLadybird, driven: boolean, events: EventSink): void {
    const { id, plant, eaten } = guest;
    watch.guest = null;
    events.emit({ type: 'LadybirdLeft', id, plant, eaten, driven });
  }
}
