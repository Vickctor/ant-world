import type { NeedsEvaluator } from '../colony/NeedsEvaluator';
import type { Stores } from '../colony/Stores';
import { mg } from '../core/units';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { FlightBalance } from './FlightBalance';
import { allMet, flightNeeds, plentiful } from './flightNeeds';
import type { NuptialFlight } from './NuptialFlight';

const BIO_DAY_MS = 86_400_000;

export interface AlateParts {
  readonly needs: NeedsEvaluator;
  readonly balance: FlightBalance;
  /** How fast the young grow now in the nest's warmth (1: at the reference temperature). */
  paceOf(state: SimState): number;
}

/**
 * The colony raises winged queens and males (M6-01, ADR-0188): when it has all it needs in
 * spring it begins, and feeds them from the stores till they have wings; then they wait in the
 * nest for the day of their flight. Those that have not flown by the autumn are fed no more.
 * Live and away run the same code. Runs after the economy.
 */
export class AlateSystem implements SimSystem {
  readonly id = 'alates';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #parts: AlateParts;

  constructor(parts: AlateParts) {
    this.#parts = parts;
  }

  update(context: SystemContext): void {
    const { state } = context;
    const { flight, colony, season } = state;
    if (!flight || !colony || !season) return;
    const { balance, needs } = this.#parts;
    const now = state.clock.worldMs;
    if (!plentiful(state, needs, balance)) flight.plentySince = null;
    else flight.plentySince ??= now;
    const day = season.yearDay(now);
    if (flight.alates) {
      if (!flight.swarm) this.#raise(context, flight, colony.stores, day);
      return;
    }
    const { fromDay, toDay } = balance.rearing;
    if (flight.wanted && day >= fromDay && day < toDay) this.#begin(context, flight);
  }

  /** The eggs for them are laid, if the colony has all it needs and has not flown this year. */
  #begin({ state, events }: SystemContext, flight: NuptialFlight): void {
    const { balance } = this.#parts;
    const needs = flightNeeds(state, balance);
    const year = state.year?.data?.year ?? 1;
    if (!needs || !allMet(needs) || flight.flownIn(year)) return;
    const { share, least, most, queens } = balance.brood;
    const count = Math.min(most, Math.max(least, Math.round(needs.workers.count * share)));
    const young = Math.round(count * queens);
    flight.alates = { queens: young, males: count - young, grown: 0 };
    events.emit({ type: 'AlatesBegun', queens: young, males: count - young });
  }

  #raise(context: SystemContext, flight: NuptialFlight, stores: Stores, day: number): void {
    const { state, events, dtBio } = context;
    const { balance, paceOf } = this.#parts;
    const { alates } = flight;
    if (!alates) return;
    const count = alates.queens + alates.males;
    const { fromDay, toDay } = balance.flying;
    if (day >= toDay || day < balance.rearing.fromDay) {
      flight.alates = null;
      events.emit({ type: 'AlatesGone', count });
      return;
    }
    const days = dtBio / BIO_DAY_MS;
    if (alates.grown >= 1) {
      eat(stores, balance.food.grown, count * days);
      return;
    }
    const fed = eat(stores, balance.food.young, count * days);
    const grown = alates.grown + (days / balance.growDays) * fed * paceOf(state);
    flight.alates = { ...alates, grown: Math.min(1, grown) };
    if (grown < 1) return;
    const { queens, males } = alates;
    events.emit({ type: 'AlatesGrown', queens, males, inWindow: day >= fromDay });
  }
}

/** They eat `portions` of `meal`; returns how much of it there was (0 … 1). */
function eat(stores: Stores, meal: FlightBalance['food']['young'], portions: number): number {
  let share = 1;
  for (const good of ['sugar', 'protein'] as const) {
    const want = meal[good] * portions;
    if (want > 0) share = Math.min(share, stores.withdraw(good, mg(want)) / want);
  }
  return share;
}
