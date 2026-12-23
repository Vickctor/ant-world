import { SOLDIER_BALANCE } from '@content/balance/soldiers';
import type { Ant } from '../colony/Ant';
import type { EventSink } from '../core/DomainEvent';
import { hashString } from '../core/hash';
import type { DifficultyPolicy } from '../difficulty/DifficultyPolicy';
import type { Shelter } from '../labor/Shelter';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { NPC_PERIOD_MS } from '../sim/timing';
import type { SpiderBite } from '../spider/SpiderBite';
import type { GardenDays } from '../spider/SpiderSystem';
import type { Squad } from '../squad/Squad';
import { isWeak, storyRng } from '../story/storyDraws';
import type { SeasonOf } from '../time/Season';
import { REGION_SURFACE } from '../world/Region';
import type { WebBalance } from './WebBalance';
import { alongWay, type WebRoutes } from './WebRoutes';
import type { SavedWeb, WebWatch } from './WebWatch';

const PLACE_SALT = hashString('web-place');
const GAP_SALT = hashString('web-gap');
const PREY_SALT = hashString('web-prey');
/** Places tried on a day before it gives up. */
const ATTEMPTS = 12;

export interface WebParts {
  readonly seed: number;
  readonly days: GardenDays;
  readonly seasons: SeasonOf;
  readonly routes: Pick<WebRoutes, 'ways'>;
  readonly bite: SpiderBite;
  readonly shelter: Shelter;
  readonly difficulty: DifficultyPolicy;
  readonly balance: WebBalance;
  readonly entrance: { readonly x: number; readonly z: number };
  /** A time step longer than this is an absence's. */
  readonly awayStepMs: number;
}

/**
 * The web spider (M7-06, ADR-0130): it spins its web across the way to the aphids and stays there.
 * A gatherer walking through it is caught now and then; ants sent round it (an avoid mark, a trail
 * another way) are safe, and a squad or a guard post strong enough tears it down. While the player
 * is away it takes an ant or two at most. Runs with the hunts, before the work.
 */
export class WebSystem implements SimSystem {
  readonly id = 'web';
  readonly periodMs = NPC_PERIOD_MS;
  readonly #parts: WebParts;
  readonly #at = new Float32Array(3);

  constructor(parts: WebParts) {
    this.#parts = parts;
  }

  update(context: SystemContext): void {
    const { state, events, dtSim } = context;
    const { webs, clock, colony } = state;
    if (!webs || !colony) return;
    if (!webs.web) {
      this.#wait(state, webs, events);
      return;
    }
    const away = dtSim > this.#parts.awayStepMs;
    const { balance, seasons } = this.#parts;
    const strength = this.#strength(state, webs.web, away);
    if (strength >= balance.tear.strength) {
      const pace = Math.min(2, strength / balance.tear.strength);
      const torn = Math.min(1, webs.web.torn + (dtSim * pace) / balance.tear.ms);
      webs.web = { ...webs.web, torn };
      if (torn >= 1) this.#end(state, webs, true, events);
      return;
    }
    const over = clock.worldMs >= webs.web.since + balance.stayMs;
    if (over || seasons.seasonAt(clock.worldMs) === 'winter') {
      this.#end(state, webs, false, events);
      return;
    }
    if (strength > 0 || !this.#hungry(state, webs.web, away)) return;
    const ant = away ? this.#unseen(state, webs.web) : this.#stuck(state, webs.web);
    if (!ant) return;
    const rest = away ? balance.awayMealMs : balance.mealMs;
    webs.web = { ...webs.web, caught: webs.web.caught + 1, hungryAt: clock.worldMs + rest };
    this.#parts.bite.strike(context, ant);
  }

  /** Spins a web now, whatever the day; false where the ants have no way long enough. */
  spin(state: SimState, webs: WebWatch, events: EventSink): boolean {
    const { balance } = this.#parts;
    const now = state.clock.worldMs;
    const spot = this.#place(state, webs);
    if (!spot) return false;
    const { x, z } = spot;
    const id = webs.nextId++;
    const spun = { since: now, hungryAt: now + balance.settleMs, caught: 0, torn: 0 };
    webs.web = { id, x, z, radiusMm: balance.radiusMm, ...spun };
    events.emit({ type: 'WebSpun', id, x, z });
    return true;
  }

  /** A drawn place on one of the ants' ways, clear of both its ends; null where there is none. */
  #place(state: SimState, { nextId }: WebWatch): { x: number; z: number } | null {
    const { seed, routes, balance, entrance } = this.#parts;
    const rng = storyRng(PLACE_SALT, seed, nextId);
    const ways = routes.ways(state);
    const [from, to] = balance.along;
    for (let attempt = 0; attempt < ATTEMPTS && ways.length > 0; attempt++) {
      const way = ways[Math.floor(rng.float() * ways.length)] ?? [];
      const { x, z } = alongWay(way, from + rng.float() * (to - from));
      const goal = Math.hypot((way.at(-2) ?? 0) - x, (way.at(-1) ?? 0) - z);
      const start = Math.hypot(entrance.x - x, entrance.z - z);
      if (goal >= balance.clear.goalMm && start >= balance.clear.entranceMm) return { x, z };
    }
    return null;
  }

  /** No web stands: one comes at its minute, on its day, to a colony that can bear it. */
  #wait(state: SimState, webs: WebWatch, events: EventSink): void {
    const { days, seasons, balance } = this.#parts;
    const { colony, clock } = state;
    const now = clock.worldMs;
    const today = days.dayOf(now);
    if (!colony || colony.workers < balance.minWorkers) return;
    if (webs.nextDay === null) webs.nextDay = today + this.#draw(webs, balance.firstDays);
    if (today < webs.nextDay) return;
    const minute = this.#draw(webs, balance.spinMin);
    if (days.minuteOfDay(now) < minute || days.minuteOfDay(now) >= balance.spinMin[1]) return;
    const fit = seasons.seasonAt(now) !== 'winter' && !isWeak(colony, balance.minWorkers);
    if (!fit || !this.spin(state, webs, events)) webs.nextDay = today + 1;
  }

  /** A whole number between the two, the same for web `nextId` whenever asked. */
  #draw({ nextId }: WebWatch, [from, to]: readonly [number, number]): number {
    const { seed } = this.#parts;
    return from + Math.floor(storyRng(GAP_SALT ^ to, seed, nextId).float() * (to - from + 1));
  }

  #end(state: SimState, webs: WebWatch, torn: boolean, events: EventSink): void {
    const { days, balance, difficulty } = this.#parts;
    const web = webs.web;
    if (!web) return;
    webs.web = null;
    clearOrders(state, web, events);
    const gap = torn ? balance.gapDays.torn : balance.gapDays.left;
    webs.nextDay = days.dayOf(state.clock.worldMs) + gap;
    events.emit({ type: 'WebGone', torn, caught: web.caught, killed: difficulty.huntKills });
  }

  /** How strong the squads and guards sent to the web are there; away, all of those sent. */
  #strength(state: SimState, web: SavedWeb, away: boolean): number {
    const { squads } = state;
    let strength = 0;
    for (const squad of squads?.list ?? []) strength += this.#sent(state, squad, web, away);
    for (const { watch } of squads?.guards?.posts ?? []) {
      strength += this.#sent(state, watch, web, away);
    }
    return strength;
  }

  #sent({ labor, colony }: SimState, squad: Squad, web: SavedWeb, away: boolean): number {
    const { nearMm } = this.#parts.balance.tear;
    const { order } = squad;
    if (order.prey !== null || Math.hypot(order.x - web.x, order.z - web.z) > nearMm) return 0;
    if (away) return squad.size;
    let strength = 0;
    for (const id of squad.ants) {
      const i = labor?.agents.indexOf(id) ?? -1;
      if (!labor || i < 0 || labor.moves.region[i] !== REGION_SURFACE) continue;
      labor.moves.position(i, this.#at, 0);
      if (this.#gap(web) > nearMm) continue;
      const might = SOLDIER_BALANCE.fight * (colony?.projects.skills.might ?? 1);
      strength += labor.agents.ants[i]?.soldier ? might : 1;
    }
    return strength;
  }

  #hungry({ clock, colony }: SimState, web: SavedWeb, away: boolean): boolean {
    const { balance, difficulty } = this.#parts;
    const share = Math.floor((colony?.workers ?? 0) * balance.atMostShare * difficulty.huntToll);
    const most = Math.min(away ? balance.awayMost : balance.atMost, share);
    return web.caught < most && clock.worldMs >= web.hungryAt;
  }

  /** A gatherer in the threads now, or null; the squads and the guards mind them. */
  #stuck({ labor, squads }: SimState, web: SavedWeb): Ant | null {
    if (!labor) return null;
    const { agents, moves } = labor;
    const reach = web.radiusMm * this.#parts.balance.stickShare;
    for (let i = 0; i < agents.count; i++) {
      if (moves.region[i] !== REGION_SURFACE || agents.ants[i]?.caste !== 'worker') continue;
      moves.position(i, this.#at, 0);
      if (this.#gap(web) > reach) continue;
      const id = agents.ids[i] ?? 0;
      if (squads?.has(id) || squads?.guards?.has(id) || squads?.isHurt(id)) continue;
      return agents.ants[i] ?? null;
    }
    return null;
  }

  /** In time nobody watched: one of the workers, if they were out and nothing leads them round. */
  #unseen(state: SimState, web: SavedWeb): Ant | null {
    const { shelter, seed } = this.#parts;
    if (shelter.keepsIn(state) || state.day?.nightRest) return null;
    if (state.marks?.covers('avoid', web.x, web.z)) return null;
    const workers = state.colony?.population.agents.filter(({ caste }) => caste === 'worker') ?? [];
    const roll = storyRng(PREY_SALT, seed, web.id * 16 + web.caught).float();
    return workers[Math.floor(roll * workers.length)] ?? null;
  }

  /** How far the position just read is from the web's middle (mm). */
  #gap({ x, z }: SavedWeb): number {
    return Math.hypot((this.#at[0] ?? 0) - x, (this.#at[2] ?? 0) - z);
  }
}

/** The squads sent to the web are done, and the mark right on it has nothing to lead round. */
function clearOrders({ squads, marks }: SimState, { x, z }: SavedWeb, events: EventSink): void {
  for (const squad of [...(squads?.list ?? [])]) {
    const { order, slot, loads } = squad;
    if (order.prey !== null || order.item !== null || order.x !== x || order.z !== z) continue;
    events.emit({ type: 'SquadEnded', slot, reason: 'done', loads });
    squads?.end(squad);
  }
  for (const mark of [...(marks?.marks ?? [])]) {
    if (mark.kind === 'avoid' && mark.x === x && mark.z === z) marks?.remove(mark.id);
  }
}
