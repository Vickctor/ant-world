import type { Ant } from '../colony/Ant';
import { drawRng } from '../core/drawRng';
import { fnvWord, hashString } from '../core/hash';
import { MS_PER_DAY } from '../core/units';
import type { DifficultyPolicy } from '../difficulty/DifficultyPolicy';
import { foodNews } from '../labor/brain/news';
import type { DemandPlanner } from '../labor/DemandPlanner';
import type { Shelter } from '../labor/Shelter';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { NPC_PERIOD_MS } from '../sim/timing';
import { strikeWorker } from '../squad/strikeWorker';
import { emptyLoad, type FoodItem, type FoodLoad } from '../world/FoodItem';
import type { FoodSpawner } from '../world/FoodSpawner';
import { spareFoodId } from '../world/foodCommandHandlers';
import type { BeakAim } from './BeakAim';
import type { BirdAct, BirdBalance, BirdVisit } from './BirdVisit';
import type { BirdVisits } from './BirdVisits';
import type { BirdWatch } from './BirdWatch';

const APPETITE_SALT = hashString('bird-appetite');
const AWAY_SALT = hashString('bird-away');

/** What a peck goes for: an ant or a food on the ground, and where it is (mm). */
export interface PeckAim {
  readonly x: number;
  readonly z: number;
  readonly ant: boolean;
}

export interface BirdParts {
  readonly seed: number;
  readonly visits: Pick<BirdVisits, 'during'>;
  readonly aim: BeakAim;
  readonly shelter: Shelter;
  readonly difficulty: DifficultyPolicy;
  readonly spawner: Pick<FoodSpawner, 'leave'>;
  readonly planner: Pick<DemandPlanner, 'slotsFor'>;
  readonly foodSlotMs: number;
  readonly balance: BirdBalance;
  /** A time step longer than this is an absence's. */
  readonly awayStepMs: number;
}

/**
 * What the birds on the clearing do to it (MV-02, ADR-0171). A visit is written before it begins
 * (`BirdVisits`); this reckons with each of its moments as the garden's time passes it, one long
 * step or many short ones alike: the hungry bird's warning, what each peck picks up, and what it
 * lets fall as it flies off. Runs with the hunts, before the work.
 */
export class BirdSystem implements SimSystem {
  readonly id = 'birds';
  readonly periodMs = NPC_PERIOD_MS;
  readonly #parts: BirdParts;
  readonly #load: FoodLoad = { sugarMg: 0, proteinMg: 0, waterMg: 0, materialMg: 0 };
  /** The last peck, for the picture; no rule reads it. */
  #last: { readonly visit: number; readonly act: number; readonly aim: PeckAim | null } | null =
    null;
  /** The step being reckoned with. */
  #context: SystemContext | null = null;
  #from = 0;
  #to = 0;
  readonly #each = (visit: BirdVisit): void => this.#live(visit);

  constructor(parts: BirdParts) {
    this.#parts = parts;
  }

  update(context: SystemContext): void {
    const { birds, clock, colony } = context.state;
    if (!birds || !colony) return;
    this.#to = clock.worldMs;
    this.#from = Math.max(birds.seenTo ?? this.#to, this.#to - MS_PER_DAY);
    birds.seenTo = this.#to;
    if (this.#from >= this.#to || context.state.time.phase !== 'established') return;
    this.#context = context;
    const away = context.dtSim > this.#parts.awayStepMs;
    this.#parts.visits.during(this.#from, this.#to, this.#each, away);
    this.#context = null;
  }

  #live(visit: BirdVisit): void {
    const context = this.#context;
    const birds = context?.state.birds;
    if (!context || !birds) return;
    const { peck, hungry } = this.#parts.balance;
    const { id, arrivesAt, acts } = visit;
    const away = context.dtSim > this.#parts.awayStepMs;
    const flownOver = visit.hungry && !away && this.#passed(arrivesAt - hungry.omenMs);
    if (flownOver && this.threatens(context.state)) {
      context.events.emit({ type: 'BirdComing', id });
    }
    for (let k = 0; k < acts.length; k++) {
      const { deed, startMs, endMs } = acts[k] as BirdAct;
      if (deed !== 'peck' && deed !== 'leave') continue;
      const share = deed === 'peck' ? peck.hit : 0;
      if (!this.#passed(arrivesAt + startMs + (endMs - startMs) * share)) continue;
      this.#do(context, birds, visit, k, away);
    }
  }

  #do(context: SystemContext, birds: BirdWatch, visit: BirdVisit, k: number, away: boolean): void {
    const act = visit.acts[k] as BirdAct;
    if (act.deed === 'leave') this.#leave(context, birds, visit, act);
    else if (away) this.#peckUnseen(context, birds, visit, k);
    else this.#peck(context, birds, visit, k);
  }

  /** Whether a hungry bird would find any ants: in rain or cold nobody is out to be warned. */
  threatens(state: SimState): boolean {
    return !this.#parts.shelter.skyKeepsIn(state);
  }

  /** Whether garden time `at` came within the step. */
  #passed(at: number): boolean {
    return at > this.#from && at <= this.#to;
  }

  /**
   * What peck `k` of `visit` goes for, or what it had once the beak was down: the picture asks as
   * the beak comes down. Null: nothing, it only turns the litter.
   */
  aimAt(state: SimState, visit: BirdVisit, k: number): PeckAim | null {
    if (this.#last?.visit === visit.id && this.#last.act === k) return this.#last.aim;
    const act = visit.acts[k];
    if (act?.deed !== 'peck' || !state.birds) return null;
    const { aim } = this.#parts;
    if (!aim.look(state, act, this.#hunts(state, state.birds, visit))) return null;
    return { x: aim.x, z: aim.z, ant: aim.ant !== null };
  }

  #peck(context: SystemContext, birds: BirdWatch, visit: BirdVisit, k: number): void {
    const { aim } = this.#parts;
    const { state } = context;
    const found = aim.look(state, visit.acts[k] as BirdAct, this.#hunts(state, birds, visit));
    const { ant, food, x, z } = aim;
    this.#last = { visit: visit.id, act: k, aim: found ? { x, z, ant: ant !== null } : null };
    if (ant) this.#strike(context, birds, visit, ant);
    else if (food) this.#eat(state, food);
  }

  /** Whether it is after the ants, and not full yet. */
  #hunts(state: SimState, birds: BirdWatch, visit: BirdVisit): boolean {
    return visit.hungry && birds.caughtBy(visit.id) < this.#most(state, visit);
  }

  /**
   * A peck nobody watched: now and then it has a worker, if any were outside. A strong guard post
   * gives warning in time (MS-10).
   */
  #peckUnseen(context: SystemContext, birds: BirdWatch, visit: BirdVisit, k: number): void {
    if (!visit.hungry) return;
    const { state } = context;
    const { shelter, seed, balance, difficulty } = this.#parts;
    const { chance, atMost } = balance.hungry.away;
    const most = Math.min(this.#most(state, visit), atMost * difficulty.huntToll);
    if (birds.caughtBy(visit.id) >= most || state.squads?.guards?.strong) return;
    if (shelter.keepsIn(state) || state.day?.nightRest) return;
    const rng = drawRng(AWAY_SALT, fnvWord(seed, visit.id >>> 0), k);
    if (!rng.chance(chance)) return;
    const workers = state.colony?.population.workers() ?? [];
    const ant = workers[Math.floor(rng.float() * workers.length)];
    if (ant) this.#strike(context, birds, visit, ant);
  }

  /** The ants it takes this visit; fewer from a colony that senses a hunter coming (M5-04b). */
  #most({ colony }: SimState, { id }: BirdVisit): number {
    const { seed, balance, difficulty } = this.#parts;
    const { appetite, atMostShare } = balance.hungry;
    const [least, greatest] = appetite;
    const wants = least + drawRng(APPETITE_SALT, seed, id >>> 0).int(greatest - least + 1);
    const wary = colony?.projects.skills.caught ?? 1;
    const share = Math.floor((colony?.workers ?? 0) * atMostShare * difficulty.huntToll);
    return Math.min(Math.round(wants * difficulty.huntToll * wary), share);
  }

  #strike(context: SystemContext, birds: BirdWatch, visit: BirdVisit, ant: Ant): void {
    const { difficulty, balance } = this.#parts;
    birds.reached(visit.id);
    const killed = strikeWorker(context, ant, 'bird', balance.hungry.scaredMs, difficulty);
    context.events.emit({ type: 'BirdStruck', antId: ant.id, killed });
  }

  /** It picks a bite out of a food on the ground. */
  #eat({ food }: SimState, item: FoodItem): void {
    if (!food) return;
    emptyLoad(this.#load);
    item.take(this.#parts.balance.peck.biteMg, this.#load);
    if (item.eaten) food.removeById(item.id);
    else food.touch();
  }

  /** It flies up: what it held falls, and those outside learn of it. */
  #leave(context: SystemContext, birds: BirdWatch, visit: BirdVisit, act: BirdAct): void {
    if (visit.drops) this.#drop(context, visit, act);
    if (!visit.hungry) return;
    const caught = birds.caughtBy(visit.id);
    if (caught === 0 && !this.threatens(context.state)) return;
    context.events.emit({ type: 'BirdLeft', id: visit.id, caught });
  }

  #drop({ state, events }: SystemContext, visit: BirdVisit, act: BirdAct): void {
    const { spawner, planner, shelter, foodSlotMs, balance } = this.#parts;
    const { food, labor, sight, clock } = state;
    const kind = visit.drops;
    const at = visit.arrivesAt + act.startMs;
    const id = food ? spareFoodId(food, at, foodSlotMs) : -1;
    if (!food || !kind || id < 0) return;
    const ahead = balance.peck.reachMm[0];
    const [x, z] = [act.x + Math.sin(act.yaw) * ahead, act.z + Math.cos(act.yaw) * ahead];
    const { insectShare, seedsShare } = balance.drops;
    const share = kind === 'insect' ? insectShare : seedsShare;
    const item = spawner.leave(kind, id, { x, z, yaw: act.yaw }, at, share);
    // Come and gone within one long step.
    if (item.goneAt <= clock.worldMs) return;
    food.add(item);
    events.emit({ type: 'FoodAppeared', id, kind });
    // With nobody out it lies there till somebody comes upon it.
    if (shelter.keepsIn(state)) return;
    sight?.seeFood(id);
    if (labor) foodNews(labor.jobs, planner, item, events);
  }
}
