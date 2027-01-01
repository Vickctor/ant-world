import type { EventSink } from '../core/DomainEvent';
import { MS_PER_MINUTE } from '../core/units';
import type { EntranceWatch } from '../entrance/EntranceWatch';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import { AntsAt, type Spot } from '../squad/AntsAt';
import type { FlightBalance } from './FlightBalance';
import type { FlightSky } from './flightDay';
import type { FlightResult, NuptialFlight, SavedSwarm } from './NuptialFlight';

export interface SwarmParts {
  readonly balance: FlightBalance;
  /** The way out they gather at (mm). */
  readonly door: Spot;
  readonly sky: Pick<FlightSky, 'dayNow'>;
  readonly watch: Pick<EntranceWatch, 'spiderNear'>;
  /** Sends the wolf spider to `door`; nothing where one is about or stays away. */
  callSpider(state: SimState, door: Spot, events: EventSink): void;
  /** A time step longer than this is an absence's. */
  readonly awayStepMs: number;
}

/**
 * The nuptial flight (M6-02, ADR-0188): the winged ants gather on the mound, then leave in turn.
 * Every whole garden minute is reckoned once, in order, so a long step gives what short ones do:
 * some are caught on the ground, fewer the more guards and squads stand by, more with a spider
 * near or in rain. In the air the day's weather decides how many get away.
 */
export class SwarmSystem implements SimSystem {
  readonly id = 'swarm';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #parts: SwarmParts;
  readonly #ants = new AntsAt();

  constructor(parts: SwarmParts) {
    this.#parts = parts;
  }

  /** They come out now. The command's handler has asked whether they may. */
  begin(state: SimState, events: EventSink): void {
    const { flight, clock } = state;
    if (!flight?.alates) return;
    const signs = this.#parts.sky.dayNow(state).count;
    const since = clock.worldMs;
    flight.swarm = { since, minutes: 0, signs, ground: 1, away: 0, lost: 0 };
    const { queens, males } = flight.alates;
    events.emit({ type: 'FlightBegan', queens, males });
  }

  update({ state, events, dtSim }: SystemContext): void {
    const { flight, clock } = state;
    if (!flight?.swarm) return;
    const { course, spiderMin } = this.#parts.balance;
    const whole = course.gatherMin + course.leaveMin;
    const away = dtSim > this.#parts.awayStepMs;
    const passed = Math.floor((clock.worldMs - flight.swarm.since) / MS_PER_MINUTE);
    for (let minute = flight.swarm.minutes; minute < Math.min(passed, whole); minute++) {
      if (minute === spiderMin && !away && state.config.difficulty !== 'kid') {
        this.#parts.callSpider(state, this.#parts.door, events);
      }
      flight.swarm = this.#minute(state, flight.swarm, away);
    }
    if (flight.swarm.minutes >= whole) this.#end(state, flight, flight.swarm, events);
  }

  /** How well they are guarded now, 0 … 1, by the squads and the guards at the door. */
  guarded(state: SimState, away: boolean): number {
    const { ground, guard } = this.#parts.balance;
    const ants = this.#ants.strength(state, this.#parts.door, ground.nearMm, away);
    return Math.min(1, ants / guard[state.config.difficulty]);
  }

  #minute(state: SimState, swarm: SavedSwarm, away: boolean): SavedSwarm {
    const { ground, course } = this.#parts.balance;
    const { minutes } = swarm;
    const hard = state.weather?.kind === 'rain' || this.#parts.watch.spiderNear(state, false);
    const rate =
      ground.lossPerMin *
      (1 - ground.guardKeeps * this.guarded(state, away)) *
      (hard ? ground.spiderTimes : 1);
    const caught = swarm.ground * rate;
    const left = swarm.ground - caught;
    const leaves =
      minutes < course.gatherMin ? 0 : left / (course.gatherMin + course.leaveMin - minutes);
    return {
      ...swarm,
      minutes: minutes + 1,
      ground: left - leaves,
      away: swarm.away + leaves,
      lost: swarm.lost + caught,
    };
  }

  #end(state: SimState, flight: NuptialFlight, swarm: SavedSwarm, events: EventSink): void {
    const { alates } = flight;
    if (!alates) return;
    const { airLoss } = this.#parts.balance;
    const { queens, males } = alates;
    const flew = Math.round(queens * swarm.away);
    const queensAway = Math.max(1, Math.round(flew * (1 - (airLoss[swarm.signs] ?? 0))));
    const result: FlightResult = {
      year: state.year?.data?.year ?? 1,
      worldMs: state.clock.worldMs,
      ...{ queens, males, queensAway },
      lostAir: Math.max(0, flew - queensAway),
      lostGround: queens - Math.max(flew, queensAway),
      signs: swarm.signs,
      stars: this.#stars(queensAway / queens),
    };
    flight.finish(result);
    events.emit({ type: 'FlightOver', queens, queensAway, stars: result.stars });
  }

  #stars(share: number): FlightResult['stars'] {
    const { two, three } = this.#parts.balance.stars;
    if (share >= three) return 3;
    return share >= two ? 2 : 1;
  }
}
