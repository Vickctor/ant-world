import type { Ant } from '../colony/Ant';
import type { ColonyLabor } from '../labor/ColonyLabor';
import type { SimState } from '../sim/SimState';
import { outOfReach } from '../spider/LoneAnts';
import type { FoodItem } from '../world/FoodItem';
import { REGION_SURFACE } from '../world/Region';
import type { BeakReach, BirdAct } from './BirdVisit';

/** What a bird picks up from the ground: seeds and dead insects. */
const EATEN = ['seeds', 'insect'] as const;

/**
 * What a peck of the bird goes for (MV-02): the ant, if it is hungry, or the food nearest to
 * where it looks, within its beak's reach. The rules ask it as the beak comes down, the picture
 * while it does, so both see the same. Allocates nothing.
 */
export class BeakAim {
  readonly #labor: ColonyLabor;
  readonly #reach: BeakReach;
  readonly #at = new Float32Array(3);
  /** What the last look found: at most one of the two, and where it is. */
  ant: Ant | null = null;
  food: FoodItem | null = null;
  x = 0;
  z = 0;
  #best = 0;

  constructor(labor: ColonyLabor, reach: BeakReach) {
    this.#labor = labor;
    this.#reach = reach;
  }

  /** Looks for what peck `act` can have; `ants`: it is after them. False when there is nothing. */
  look(state: SimState, act: BirdAct, ants: boolean): boolean {
    this.ant = null;
    this.food = null;
    this.#best = Number.POSITIVE_INFINITY;
    if (ants) this.#lookForAnts(state, act);
    if (!this.ant) this.#lookForFood(state, act);
    return this.ant !== null || this.food !== null;
  }

  #lookForAnts({ squads, trails }: SimState, act: BirdAct): void {
    const { agents, moves } = this.#labor;
    for (let i = 0; i < agents.count; i++) {
      if (moves.region[i] !== REGION_SURFACE || agents.ants[i]?.caste !== 'worker') continue;
      moves.position(i, this.#at, 0);
      const [x, z] = [this.#at[0] ?? 0, this.#at[2] ?? 0];
      if (squads?.isHurt(agents.ids[i] ?? 0) || !this.#nearer(act, x, z)) continue;
      // The guards give warning in time, and a roof over the trail hides those on it.
      if (outOfReach(x, z, squads, trails)) continue;
      this.#take(act, x, z);
      this.ant = agents.ants[i] ?? null;
    }
  }

  #lookForFood({ food }: SimState, act: BirdAct): void {
    for (const item of food?.items ?? []) {
      if (item.eaten || !(EATEN as readonly string[]).includes(item.kind)) continue;
      if (!this.#nearer(act, item.x, item.z)) continue;
      this.#take(act, item.x, item.z);
      this.food = item;
    }
  }

  /** Whether (x, z) is within reach, and nearer to where it looks than the best so far. */
  #nearer(act: BirdAct, x: number, z: number): boolean {
    if (Math.hypot(x - act.toX, z - act.toZ) >= this.#best) return false;
    const [near, far] = this.#reach.reachMm;
    const away = Math.hypot(x - act.x, z - act.z);
    if (away < near || away > far) return false;
    const turn = Math.atan2(x - act.x, z - act.z) - act.yaw;
    return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) <= this.#reach.sideRad;
  }

  #take(act: BirdAct, x: number, z: number): void {
    this.#best = Math.hypot(x - act.toX, z - act.toZ);
    this.x = x;
    this.z = z;
  }
}
