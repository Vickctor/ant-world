import { MS_PER_MINUTE } from '@domain/core/units';
import type { FlightBalance } from '@domain/flight/FlightBalance';
import type { FlightSky } from '@domain/flight/flightDay';
import { flightNeeds } from '@domain/flight/flightNeeds';
import type { NuptialFlight } from '@domain/flight/NuptialFlight';
import type { SwarmSystem } from '@domain/flight/SwarmSystem';
import type { SimState } from '@domain/sim/SimState';
import type { FlightInfo, SwarmInfo } from '../flightInfo';

export interface FlightAnswerParts {
  readonly balance: FlightBalance;
  readonly sky: Pick<FlightSky, 'dayNow'>;
  readonly swarm: Pick<SwarmSystem, 'guarded'>;
  readonly post: FlightInfo['post'];
}

/** What the port answers about the nuptial flight (M6). */
export class FlightAnswers {
  readonly #parts: FlightAnswerParts;

  constructor(parts: FlightAnswerParts) {
    this.#parts = parts;
  }

  info(state: SimState): FlightInfo | null {
    const { flight, season, clock } = state;
    const { balance, sky, post } = this.#parts;
    const needs = flightNeeds(state, balance);
    if (!flight || !season || !needs || !state.colony?.queen) return null;
    const year = state.year?.data?.year ?? 1;
    const day = season.yearDay(clock.worldMs);
    return {
      wanted: flight.wanted,
      needs,
      rearingTime: day >= balance.rearing.fromDay && day < balance.rearing.toDay,
      flownThisYear: flight.flownIn(year),
      alates: flight.alates,
      swarm: this.#swarm(state, flight),
      day: sky.dayNow(state),
      guardSize: balance.guard[state.config.difficulty],
      post,
      hardYears: hardYears(flight, year),
      results: flight.results,
      unseen: flight.unseen,
    };
  }

  #swarm(state: SimState, { swarm }: NuptialFlight): SwarmInfo | null {
    if (!swarm) return null;
    const { course } = this.#parts.balance;
    return {
      passedMs: state.clock.worldMs - swarm.since,
      wholeMs: (course.gatherMin + course.leaveMin) * MS_PER_MINUTE,
      ...{ ground: swarm.ground, away: swarm.away, lost: swarm.lost },
      guarded: this.#parts.swarm.guarded(state, false),
    };
  }
}

/** The years over that went by without a flight. */
function hardYears(flight: NuptialFlight, now: number): number[] {
  const years: number[] = [];
  for (let year = flight.fromYear; year < now; year++) {
    if (!flight.flownIn(year)) years.push(year);
  }
  return years;
}
