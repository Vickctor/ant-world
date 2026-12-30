import type { FoodItem } from '../../world/FoodItem';
import { rimAt, widestRim } from '../../world/foodRim';
import type { RegionId } from '../../world/Region';
import { STEP_TAKE } from '../AntAgents';
import type { DemandPlanner } from '../DemandPlanner';
import type { BrainKit } from './BrainKit';
import { cellsUnder, type SurfaceCells } from './LaborPlaces';

/** The near side of the food an ant comes to first (radians off its way, either side). */
const NEAR_RAD = 0.75;
/** The golden angle: ants one after the other want places far apart. */
const GOLDEN_RAD = Math.PI * (3 - Math.sqrt(5));
/** She walks round the food in steps no longer than this (mm), nor wider (radians). */
const STEP_MM = 2.4;
const STEP_RAD = 0.5;
/** Places looked at round a piece, and how near to one (radians) she is there. */
const PLACES = 32;
const THERE_RAD = 0.01;
const TURN = 2 * Math.PI;
/** A side where the food reaches less than this share of its widest is a hollow: no place. */
const HOLLOW = 0.2;
/** With no room left she stands this much nearer to the others. */
const SQUEEZE = 0.55;
/** As many eaters as can be told apart round one piece. */
const MOST_EATERS = 64;

/**
 * Places round a piece of food (M8-19): with the mouth at its drawn edge, apart from the others
 * who eat there, and all round it. Each ant has a side of her own she would like; she comes to
 * the near side and walks along the edge to the free place nearest to that. Where she is going
 * follows from where she stands, so there is nothing to save.
 */
export class FoodPlaces {
  readonly #kit: BrainKit;
  readonly #planner: DemandPlanner;
  readonly #surface: SurfaceCells;
  readonly #pos = new Float32Array(3);
  /** Where the others eat: x, z of each. */
  readonly #eaters = new Float32Array(MOST_EATERS * 2);
  #eating = 0;
  /** How far she keeps from them now (mm). */
  #apart = 0;

  constructor(kit: BrainKit, planner: DemandPlanner, surface: SurfaceCells) {
    this.#kit = kit;
    this.#planner = planner;
    this.#surface = surface;
  }

  /** From the garden to the near side of the food's edge. */
  approach(i: number, item: FoodItem): void {
    const here = this.#angleOf(i, item);
    const side = turnTo(here, this.#wanted(i, item));
    this.#aim(i, item, here + Math.min(NEAR_RAD, Math.max(-NEAR_RAD, side)));
  }

  /** At the edge: whether she stays here; otherwise she is sent a step along it. */
  settle(i: number, item: FoodItem): boolean {
    const here = this.#angleOf(i, item);
    this.#look(i, item);
    this.#apart = this.#kit.balance.eating.apartMm;
    let way = this.#find(i, item, here);
    if (way === null) {
      // No room anywhere: she squeezes in between two others, or stays where she is.
      this.#apart *= SQUEEZE;
      way = this.#find(i, item, here);
    }
    if (way === null || Math.abs(way) < THERE_RAD) return true;
    const step = this.#step(i, item, here);
    this.#aim(i, item, here + Math.max(-step, Math.min(step, way)));
    return false;
  }

  /** How far the middle of ant `i` is from the food's when her mouth is at its edge there (mm). */
  standAt(i: number, item: FoodItem, angle: number): number {
    const { mouthMm, soldier, sipMm, biteMm } = this.#kit.balance.eating;
    const large = this.#kit.agents.ants[i]?.soldier ? soldier : 1;
    const into = this.#planner.carryOf(item.kind) === 'crop' ? sipMm : biteMm;
    return rimAt(item, angle) + mouthMm * large - into;
  }

  /**
   * The way (radians, to either side) to the free place nearest to the side she would like;
   * null: there is none. The places lie at fixed angles, wherever she looks from, so she walks
   * to one and stops there.
   */
  #find(i: number, item: FoodItem, here: number): number | null {
    const wanted = this.#wanted(i, item);
    for (let k = 0; k < PLACES; k++) {
      // Hers, then by turns one farther to either side of it.
      const off = Math.ceil(k / 2) * (k % 2 === 0 ? 1 : -1);
      const angle = wanted + (off * TURN) / PLACES;
      if (!this.#free(i, item, angle)) continue;
      const short = turnTo(here, angle);
      if (this.#clear(i, item, here, short)) return short;
      const long = short - Math.sign(short) * TURN;
      if (this.#clear(i, item, here, long)) return long;
    }
    return null;
  }

  /** Whether nothing is in the way from angle `here` over `turn` along the edge. */
  #clear(i: number, item: FoodItem, here: number, turn: number): boolean {
    const way = Math.sign(turn);
    let turned = 0;
    while (turned < Math.abs(turn)) {
      turned = Math.min(Math.abs(turn), turned + this.#step(i, item, here + way * turned));
      if (!this.#open(i, item, here + way * turned)) return false;
    }
    return true;
  }

  #step(i: number, item: FoodItem, angle: number): number {
    return Math.min(STEP_RAD, STEP_MM / this.standAt(i, item, angle));
  }

  /** Whether there is food to reach there, and nobody eats too near. */
  #free(i: number, item: FoodItem, angle: number): boolean {
    if (rimAt(item, angle) < HOLLOW * widestRim(item)) return false;
    const r = this.standAt(i, item, angle);
    const x = item.x + Math.cos(angle) * r;
    const z = item.z + Math.sin(angle) * r;
    for (let k = 0; k < this.#eating; k++) {
      const dx = x - (this.#eaters[k * 2] ?? 0);
      const dz = z - (this.#eaters[k * 2 + 1] ?? 0);
      if (dx * dx + dz * dz < this.#apart * this.#apart) return false;
    }
    return true;
  }

  /** Whether an ant can stand there: no stone or stem in the way. */
  #open(i: number, item: FoodItem, angle: number): boolean {
    const r = this.standAt(i, item, angle);
    return this.#cellAt(i, item.x + Math.cos(angle) * r, item.z + Math.sin(angle) * r, 0) >= 0;
  }

  /** The free cell of (x, z) on the ground ant `i` is on, or one within `radius`. */
  #cellAt(i: number, x: number, z: number, radius: number): number {
    const { moves, places } = this.#kit;
    const region = (moves.region[i] ?? 0) as RegionId;
    // The far forest's coarse cells are wide: one with a stone in it is still open beside it.
    const lenient = region === places.far?.region ? 1 : radius;
    return cellsUnder(places, this.#surface, region).nearestWalkable(x, z, lenient);
  }

  #aim(i: number, item: FoodItem, angle: number): void {
    const r = this.standAt(i, item, angle);
    const x = item.x + Math.cos(angle) * r;
    const z = item.z + Math.sin(angle) * r;
    const cell = this.#cellAt(i, x, z, 1);
    if (cell >= 0) this.#kit.moves.aimAt(i, cell, x, z);
  }

  /** Notes where the others eat at `item`. */
  #look(i: number, item: FoodItem): void {
    const { agents, moves } = this.#kit;
    let n = 0;
    for (let j = 0; j < agents.count && n < MOST_EATERS; j++) {
      if (j === i || agents.step[j] !== STEP_TAKE || agents.item[j] !== item.id) continue;
      moves.position(j, this.#pos, 0);
      this.#eaters[n * 2] = this.#pos[0] ?? 0;
      this.#eaters[n * 2 + 1] = this.#pos[2] ?? 0;
      n++;
    }
    this.#eating = n;
  }

  /** The side of the food ant `i` would like: her own at every piece. */
  #wanted(i: number, item: FoodItem): number {
    return ((this.#kit.agents.ids[i] ?? 0) + (item.id % 7)) * GOLDEN_RAD;
  }

  #angleOf(i: number, item: FoodItem): number {
    this.#kit.moves.position(i, this.#pos, 0);
    return Math.atan2((this.#pos[2] ?? 0) - item.z, (this.#pos[0] ?? 0) - item.x);
  }
}

/** The shorter turn from angle `from` to `to`, −π … π. */
function turnTo(from: number, to: number): number {
  const turn = (to - from) % TURN;
  if (turn > Math.PI) return turn - TURN;
  return turn < -Math.PI ? turn + TURN : turn;
}
