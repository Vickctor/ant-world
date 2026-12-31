import { MORTALITY_BALANCE } from '@content/balance/mortality';
import type { BirdVisits } from '../bird/BirdVisits';
import type { Ant } from '../colony/Ant';
import { loseQueen, queenCanBeLost } from '../colony/succession';
import { MS_PER_MINUTE } from '../core/units';
import type { DifficultyPolicy } from '../difficulty/DifficultyPolicy';
import type { Shelter } from '../labor/Shelter';
import type { Prey } from '../prey/Prey';
import type { PreyHerd } from '../prey/PreyHerd';
import type { PreyMotion } from '../prey/PreyMotion';
import { fightLossFactor, guardsToScare } from '../projects/upgradeEffects';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { NPC_PERIOD_MS } from '../sim/timing';
import type { LoneAnts } from './LoneAnts';
import type { SpiderBalance } from './SpiderBalance';
import type { SpiderBite } from './SpiderBite';
import type { SpiderVisits } from './SpiderVisits';

/** The garden's clock, in the player's time zone. */
export interface GardenDays {
  dayOf(worldMs: number): number;
  minuteOfDay(worldMs: number): number;
}

export interface SpiderParts {
  readonly visits: SpiderVisits;
  readonly motion: PreyMotion;
  readonly lone: LoneAnts;
  readonly bite: SpiderBite;
  readonly days: GardenDays;
  readonly shelter: Shelter;
  readonly difficulty: DifficultyPolicy;
  readonly balance: SpiderBalance;
  /** The birds: while one is about, the spider lies still and hunts nobody (MV-02). */
  readonly birds: Pick<BirdVisits, 'near'>;
  readonly entrance: { readonly x: number; readonly z: number };
  /** A spider begins to leave this long before its stay is over. */
  readonly leaveAheadMs: number;
  /** A time step longer than this is an absence's. */
  readonly awayStepMs: number;
}

/**
 * The wolf spider that comes by once a day and catches lone ants (MS-11, ADR-0067). It walks and
 * is hunted as the garden's other insects are (`PreyHerd`, `HuntSystem`); this says when it comes
 * and whom it goes for. It leaves the ants in company alone, has only so much appetite, and eats
 * each catch on the spot. While the player is away it takes one ant or so from those outside.
 * Runs with the hunts, before the work: an ant lost frees its slot in the same tick.
 */
export class SpiderSystem implements SimSystem {
  readonly id = 'spider';
  readonly periodMs = NPC_PERIOD_MS;
  readonly #parts: SpiderParts;
  readonly #at = new Float32Array(3);

  constructor(parts: SpiderParts) {
    this.#parts = parts;
  }

  update(context: SystemContext): void {
    const { state, dtSim } = context;
    const herd = state.prey;
    if (!herd || !state.colony) return;
    const guards = state.squads?.guards;
    if (guards) {
      guards.strongAt = guardsToScare(state.colony.projects, guards.rules.strong);
      const { watch, might } = state.colony.projects.skills;
      guards.alertMm = guards.rules.alertMm * watch;
      guards.weigh(state.colony.population, might);
    }
    this.#arrive(context, herd);
    const now = state.clock.worldMs;
    const away = dtSim > this.#parts.awayStepMs;
    for (const prey of herd.items) {
      if (prey.kind !== 'spider') continue;
      prey.rushing = false;
      prey.lyingLow = !away && this.#parts.birds.near(now) !== null;
      if (this.#parts.motion.gone(prey, now)) this.#tellLeft(context, prey);
      // The founding queen is sealed in her chamber (M10-09).
      else if (state.time.phase === 'established') this.#hunt(context, herd, prey, away);
    }
  }

  #hunt(context: SystemContext, herd: PreyHerd, prey: Prey, away: boolean): void {
    if (context.state.colony?.workers === 0) this.#raid(context, prey);
    else if (away) this.#takeUnseen(context, prey);
    else if (!prey.lyingLow) this.#stalk(context, herd, prey);
  }

  /** The day's spider comes in at its minute; a new garden's first one the next day. */
  #arrive({ state, events }: SystemContext, herd: PreyHerd): void {
    const { days, visits } = this.#parts;
    const now = state.clock.worldMs;
    const today = days.dayOf(now);
    if (herd.spiderDay === null) herd.spiderDay = today;
    if (herd.spiderDay >= today) return;
    const late = days.minuteOfDay(now) - visits.minuteOf(today);
    if (late < 0) return;
    herd.spiderDay = today;
    const visit = visits.from(now - late * MS_PER_MINUTE);
    if (visit.leavesAt <= now || herd.full || herd.byId(visit.id)) return;
    herd.add(visit);
    events.emit({ type: 'SpiderCame', id: visit.id });
  }

  /** Awake and hungry: it goes for the nearest lone ant in sight, and has it once close. */
  #stalk(context: SystemContext, herd: PreyHerd, prey: Prey): void {
    const appetite = this.#appetite(context.state, prey);
    if (prey.held || prey.harried || !this.#hungry(context.state, prey, appetite)) {
      return;
    }
    const { lone, motion, balance } = this.#parts;
    herd.spot(prey, this.#at);
    const [x = 0, z = 0] = this.#at;
    const { squads, trails, works } = context.state;
    // Behind a whole rampart it finds nobody at the mouth (M8-03).
    const mouth = this.#mouthOpen(context.state) && !works?.rampart?.done;
    const i = lone.nearest(x, z, squads, mouth, trails);
    if (i < 0) return;
    if (Math.hypot(lone.x - x, lone.z - z) > balance.strikeMm) {
      motion.rush(prey, lone.x, lone.z);
      return;
    }
    const ant = context.state.labor?.agents.ants[i];
    if (ant) this.#take(context, prey, ant, context.state.clock.worldMs);
  }

  /**
   * Time nobody watched: it took its ants at their times, if any were outside. A guard post
   * strong enough for it keeps them all safe (MS-10; live only those near the post).
   */
  #takeUnseen(context: SystemContext, prey: Prey): void {
    const { state } = context;
    if (state.squads?.guards?.strong) return;
    const { visits, shelter, balance, difficulty } = this.#parts;
    const most = Math.min(
      this.#appetite(state, prey),
      Math.ceil(balance.awayAppetite * difficulty.huntToll),
    );
    while (!shelter.keepsIn(state) && this.#hungry(state, prey, most)) {
      const workers = state.colony?.population.workers();
      const ant = workers?.[visits.victim(prey.id, prey.meals, workers.length)];
      if (!ant) return;
      this.#take(context, prey, ant, this.#due(prey));
    }
  }

  /**
   * No worker left to bar its way (M10-08, ADR-0138): through an open entrance it has the
   * queen, where the mode lets her be lost.
   */
  #raid({ state, events, bioMs }: SystemContext, prey: Prey): void {
    const { difficulty, balance } = this.#parts;
    const { colony, clock } = state;
    const due = this.#due(prey);
    if (!colony?.queen || !this.#mouthOpen(state) || clock.worldMs < due) return;
    if (!queenCanBeLost(colony, difficulty, MORTALITY_BALANCE.succession)) return;
    prey.caught(clock.worldMs + balance.mealMs, clock.worldMs + balance.hungryAgainMs);
    const death = { cause: 'spider' as const, bioMs, massMg: 0 };
    loseQueen(colony, difficulty.queenSucceeds, MORTALITY_BALANCE.succession, death, events);
  }

  /** The entrance lets it at those going in and out: open, and no strong guard there (MS-07). */
  #mouthOpen({ temporary, squads }: SimState): boolean {
    if (temporary?.seal.shut) return false;
    const { x, z } = this.#parts.entrance;
    return !squads?.guards?.covers(x, z);
  }

  #take(context: SystemContext, prey: Prey, ant: Ant, at: number): void {
    const { bite, balance } = this.#parts;
    prey.caught(at + balance.mealMs, at + balance.hungryAgainMs);
    bite.strike(context, ant);
  }

  /** Whether it hunts now: not yet full, hungry again, and not on its way out. */
  #hungry({ clock, colony }: SimState, prey: Prey, appetite: number): boolean {
    const { balance, leaveAheadMs, difficulty } = this.#parts;
    const share = balance.atMostShare * difficulty.huntToll;
    const most = Math.min(appetite, Math.floor((colony?.workers ?? 0) * share));
    const due = this.#due(prey);
    const leaving = prey.leavesAt - leaveAheadMs;
    return !prey.bolting && prey.meals < most && clock.worldMs >= due && due < leaving;
  }

  /** When it hunts next: it looks round for a while before its first catch. */
  #due(prey: Prey): number {
    return prey.hungryAt + (prey.meals === 0 ? this.#parts.balance.settleMs : 0);
  }

  /**
   * The ants it takes this visit: fewer from a colony that sprays formic acid (M5-04) or senses
   * it coming (M5-04b).
   */
  #appetite({ colony }: SimState, prey: Prey): number {
    const wary = colony?.projects.skills.caught ?? 1;
    const toll = this.#parts.difficulty.huntToll * fightLossFactor(colony?.projects) * wary;
    return Math.round(this.#parts.visits.appetite(prey.id) * toll);
  }

  /** It walks out of the garden now (the `PreySystem` takes it away in this same tick). */
  #tellLeft({ events }: SystemContext, prey: Prey): void {
    const killed = this.#parts.difficulty.huntKills;
    events.emit({ type: 'SpiderLeft', caught: prey.meals, killed, driven: prey.bolting });
  }
}
