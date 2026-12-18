import { ROUTE_ARRIVED, ROUTE_WALKING } from '../agents/RouteFollower';
import { FNV_START, fnvWord, hashString, mix32 } from '../core/hash';
import type { Rng } from '../core/Rng';
import { SeededRng } from '../core/SeededRng';
import { REGION_PLANT, REGION_SURFACE } from '../world/Region';
import type { SurfaceNav } from '../world/SurfaceNav';
import type { AntsNear } from './AntsNear';
import { huntFrom, huntUntil } from './AphidHunt';
import type { Prey } from './Prey';
import type { PreyBalance, PreyKind, PreyReaction } from './PreyBalance';
import type { PreyHerd } from './PreyHerd';

/** Where the insects can go: the ground, its limits, and each plant's way up to its aphids. */
export interface PreyPlaces {
  readonly surface: SurfaceNav;
  readonly halfMm: number;
  readonly entrance: { readonly x: number; readonly z: number };
  /** By the plant's index: the ground cell at its foot, and the cells beside the aphids. */
  readonly plants: readonly { readonly footCell: number; readonly aphidCells: readonly number[] }[];
}

/** How far to either side an insect turns when it makes for somewhere (radians). */
const FLEE_TURN = 0.5;
/** Every failed try widens it by this much: it finds a way round. */
const WIDER_PER_TRY = 0.35;
/** A short stop when no way is free, before it looks again. */
const STUCK_MS = 600;
/** A worn-out insect's pace, and one's that gets away but has no faster gait of its own. */
const WORN_PACE = 0.5;
const BOLT_PACE = 2;
/** How far (cells) from a drawn point the insect may be put down after an absence. */
const RESEAT_SEARCH_CELLS = 6;
/** Walks of one step: reaching a place and setting off again, at most this often. */
const MAX_LEGS = 3;

const TURN_SALT = hashString('prey-turn');

/**
 * How the insects walk (MS-08, ADR-0065): straight from place to place over open ground, with a
 * rest at each; away from ants or rolled up, as their kind does; a ladybird larva up the plant
 * to the aphids; and towards the garden's edge when their time is up. Each decision draws from a
 * stream of its own (the insect's id and the number of its decision), so a saved game goes on
 * exactly as the one that was never closed.
 */
export class PreyMotion {
  readonly #seed: number;
  readonly #herd: PreyHerd;
  readonly #places: PreyPlaces;
  readonly #balance: PreyBalance;
  readonly #ants: AntsNear;
  readonly #tireMs: Readonly<Record<PreyKind, number>> | null;
  readonly #at = new Float32Array(3);
  readonly #ant = new Float32Array(2);
  readonly #walked = new Uint8Array(1);

  constructor(
    seed: number,
    herd: PreyHerd,
    places: PreyPlaces,
    balance: PreyBalance,
    ants: AntsNear,
    tireMs: Readonly<Record<PreyKind, number>> | null = null,
  ) {
    this.#seed = seed >>> 0;
    this.#herd = herd;
    this.#places = places;
    this.#balance = balance;
    this.#ants = ants;
    this.#tireMs = tireMs;
  }

  /** Moves `prey` for `dtMs`, to motion time `simMs` and garden time `worldMs`. */
  step(prey: Prey, simMs: number, dtMs: number, worldMs: number): void {
    const kind = this.#balance.kinds[prey.kind];
    prey.walking = false;
    prey.eating = false;
    const worn = prey.tiredMs >= (this.#tireMs?.[prey.kind] ?? Number.POSITIVE_INFINITY);
    if (prey.held || stands(prey, worldMs)) {
      this.#halt(prey);
      prey.eating = !prey.held && worldMs < prey.mealUntil;
    } else {
      const heedless = worn || prey.bolting;
      if (kind.reaction && !heedless && looksNow(prey, simMs, dtMs, this.#balance.lookMs)) {
        this.#look(prey, kind.reaction, simMs);
      }
      const budget = (this.#pace(prey, simMs, worn) * dtMs) / 1_000;
      if (!this.#onErrand(prey, worldMs, budget)) this.#roam(prey, simMs, worldMs, budget);
    }
    this.#tire(prey, simMs, dtMs);
    this.#herd.moves.orient(prey.slot, dtMs / 1_000, prey.walking, kind.turnRadPerS);
  }

  /** How fast it goes now (mm/s): startled or getting away faster, worn out slower. */
  #pace(prey: Prey, simMs: number, worn: boolean): number {
    const { speedMmPerS, reaction, rushMmPerS } = this.#balance.kinds[prey.kind];
    if (prey.rushing) return rushMmPerS ?? speedMmPerS;
    if (worn && !prey.bolting) return speedMmPerS * WORN_PACE;
    const fast = Math.max(speedMmPerS, reaction?.speedMmPerS ?? 0);
    if (prey.bolting) return fast * (fast > speedMmPerS ? 1 : BOLT_PACE);
    return simMs < prey.startledUntil ? (reaction?.speedMmPerS ?? speedMmPerS) : speedMmPerS;
  }

  /** Running from the ants wears it out (MS-09); it gets its breath back as fast. */
  #tire(prey: Prey, simMs: number, dtMs: number): void {
    const running = prey.walking && simMs < prey.startledUntil;
    if (running) prey.tiredMs += dtMs;
    else if (!prey.harried) prey.tiredMs = Math.max(0, prey.tiredMs - dtMs);
  }

  /** Whether its stay is over and it is at the edge, or past its time. */
  gone(prey: Prey, worldMs: number): boolean {
    if (prey.held) return false;
    if (worldMs >= prey.leavesAt) return true;
    return (
      this.#leaving(prey, worldMs) &&
      this.#herd.moves.region[prey.slot] === REGION_SURFACE &&
      this.#herd.moves.cell[prey.slot] === prey.exitCell
    );
  }

  /**
   * Puts `prey` where it may well be at garden time `worldMs`, after time nobody watched: a
   * hunting larva at the aphids, one about to leave near its way out, any other anywhere.
   */
  reseat(prey: Prey, worldMs: number): void {
    const { moves, route } = this.#herd;
    const rng = this.#turn(prey);
    prey.startledUntil = 0;
    prey.restUntil = 0;
    prey.errand = 'roam';
    const plant = this.#places.plants[prey.plant];
    if (plant && this.#hunting(prey, worldMs)) {
      const cell = aphidCell(prey, plant.aphidCells);
      moves.place(prey.slot, REGION_PLANT + prey.plant, cell, 0);
      this.#sendUp(prey);
    } else {
      const cell = this.#leaving(prey, worldMs) ? prey.exitCell : this.#anywhere(prey, rng);
      moves.place(prey.slot, REGION_SURFACE, cell, rng.float() * 2 * Math.PI);
    }
    route.bump(prey.slot);
  }

  /** A squad sets on it up on its plant (MS-09): it lets itself fall to the plant's foot. */
  fall(prey: Prey): void {
    const { moves, route } = this.#herd;
    const plant = this.#places.plants[(moves.region[prey.slot] ?? 0) - REGION_PLANT];
    if (!plant) return;
    moves.place(prey.slot, REGION_SURFACE, plant.footCell, this.#turn(prey).float() * 2 * Math.PI);
    route.bump(prey.slot);
    prey.errand = 'roam';
  }

  /** It goes straight for (x, z), an ant there (the spider, MS-11); false when it cannot. */
  rush(prey: Prey, x: number, z: number): boolean {
    const { surface } = this.#places;
    const to = surface.cellAt(x, z);
    this.#halt(prey);
    const from = this.#herd.moves.cell[prey.slot] ?? 0;
    if (to === from || !surface.isWalkable(to) || !surface.clearLine(from, to)) return false;
    this.#herd.moves.setTarget(prey.slot, to);
    prey.rushing = true;
    return true;
  }

  #hunting(prey: Prey, worldMs: number): boolean {
    return worldMs >= huntFrom(prey, this.#balance) && worldMs < huntUntil(prey, this.#balance);
  }

  #leaving(prey: Prey, worldMs: number): boolean {
    return worldMs >= prey.leavesAt - this.#balance.leaveAheadMs;
  }

  /** Looks for an ant close by: startled by one, it stops or makes off from it. */
  #look(prey: Prey, reaction: PreyReaction, simMs: number): void {
    const { moves } = this.#herd;
    moves.position(prey.slot, this.#at, 0);
    const x = this.#at[0] ?? 0;
    const z = this.#at[2] ?? 0;
    if (!this.#ants.nearest(x, z, reaction.radiusMm, this.#ant)) return;
    prey.startledUntil = simMs + reaction.calmMs;
    this.#halt(prey);
    if (reaction.kind === 'curl') {
      prey.restUntil = prey.startledUntil;
      return;
    }
    prey.restUntil = 0;
    const away = Math.atan2(z - (this.#ant[1] ?? 0), x - (this.#ant[0] ?? 0));
    this.#setOff(prey, away, FLEE_TURN);
  }

  /** A ladybird larva on its way up to the aphids, at them, or down again; false: it roams. */
  #onErrand(prey: Prey, worldMs: number, budget: number): boolean {
    const plant = this.#places.plants[prey.plant];
    if (!plant || prey.harried || prey.bolting) return false;
    const { route } = this.#herd;
    const hunting = worldMs < huntUntil(prey, this.#balance);
    if (hunting && prey.errand === 'roam') {
      prey.errand = 'up';
      this.#halt(prey);
    }
    if (!hunting && prey.errand === 'up') {
      prey.errand = 'down';
      this.#halt(prey);
    }
    if (prey.errand === 'roam') return false;
    this.#aim(prey);
    const status = route.walk(prey.slot, budget, this.#walked);
    prey.walking = this.#walked[0] === 1;
    if (status === ROUTE_WALKING) return true;
    if (prey.errand === 'up') prey.eating = status === ROUTE_ARRIVED;
    else prey.errand = 'roam';
    return true;
  }

  /** Stops where it stands: on open ground that is its cell now, not the one it set off from. */
  #halt(prey: Prey): void {
    const { moves } = this.#herd;
    const { slot } = prey;
    moves.clearTarget(slot);
    if (moves.region[slot] !== REGION_SURFACE) return;
    moves.position(slot, this.#at, 0);
    const here = this.#places.surface.nearestWalkable(this.#at[0] ?? 0, this.#at[2] ?? 0, 2);
    if (here >= 0) moves.cell[slot] = here;
  }

  #sendUp(prey: Prey): void {
    prey.errand = 'up';
    this.#aim(prey);
  }

  /** Its errand's goal, kept without `setGoal`, which would make it stop on every step. */
  #aim(prey: Prey): void {
    const { route } = this.#herd;
    const plant = this.#places.plants[prey.plant];
    if (!plant) return;
    const up = prey.errand === 'up';
    route.goalRegion[prey.slot] = up ? REGION_PLANT + prey.plant : REGION_SURFACE;
    route.goalCell[prey.slot] = up ? aphidCell(prey, plant.aphidCells) : plant.footCell;
    route.tieBreak[prey.slot] = prey.id >>> 0;
  }

  /** Walks on to its place, rests there, then picks the next one. */
  #roam(prey: Prey, simMs: number, worldMs: number, budgetMm: number): void {
    const { moves } = this.#herd;
    let budget = budgetMm;
    for (let leg = 0; leg < MAX_LEGS && budget > 0; leg++) {
      if (!moves.hasTarget(prey.slot)) {
        if (simMs < prey.restUntil || !this.#pickNext(prey, simMs, worldMs)) return;
      }
      budget = moves.move(prey.slot, budget);
      prey.walking = true;
      if (!moves.hasTarget(prey.slot)) this.#rest(prey, simMs, worldMs);
    }
  }

  #rest(prey: Prey, simMs: number, worldMs: number): void {
    if (simMs < prey.startledUntil || this.#leaving(prey, worldMs)) return;
    const [shortest, longest] = this.#balance.kinds[prey.kind].pauseMs;
    prey.restUntil = simMs + shortest + (longest - shortest) * this.#turn(prey).float();
  }

  /** The next place to walk to: the way out when its time is up, or anywhere ahead. */
  #pickNext(prey: Prey, simMs: number, worldMs: number): boolean {
    const { moves } = this.#herd;
    const { surface } = this.#places;
    const leaving = this.#leaving(prey, worldMs);
    const cell = moves.cell[prey.slot] ?? 0;
    if (leaving && cell !== prey.exitCell && surface.clearLine(cell, prey.exitCell)) {
      moves.setTarget(prey.slot, prey.exitCell);
      return true;
    }
    moves.position(prey.slot, this.#at, 0);
    const x = this.#at[0] ?? 0;
    const z = this.#at[2] ?? 0;
    const atEdge = this.#atEdge(x, z);
    const drift = this.#balance.kinds[prey.kind].driftRad;
    const goal = leaving
      ? surface.centreOf(prey.exitCell)
      : atEdge || drift === undefined
        ? INWARD
        : this.#places.entrance;
    const heading = Math.atan2(goal.z - z, goal.x - x);
    const spread = leaving || atEdge ? FLEE_TURN : (drift ?? Math.PI);
    if (this.#setOff(prey, heading, spread)) return true;
    prey.restUntil = simMs + STUCK_MS;
    return false;
  }

  /** Sets off about `heading`, within `spread` of it at first; false when no way is free. */
  #setOff(prey: Prey, heading: number, spread: number): boolean {
    const { moves } = this.#herd;
    const { surface } = this.#places;
    const rng = this.#turn(prey);
    const [near, far] = this.#balance.kinds[prey.kind].reachMm;
    const cell = moves.cell[prey.slot] ?? 0;
    moves.position(prey.slot, this.#at, 0);
    const from = { x: this.#at[0] ?? 0, z: this.#at[2] ?? 0 };
    for (let attempt = 0; attempt < this.#balance.ground.attempts; attempt++) {
      const turn = (rng.float() * 2 - 1) * Math.min(Math.PI, spread + attempt * WIDER_PER_TRY);
      const reach = near + (far - near) * rng.float();
      const x = from.x + Math.cos(heading + turn) * reach;
      const z = from.z + Math.sin(heading + turn) * reach;
      if (!this.#roomAt(x, z)) continue;
      const to = surface.cellAt(x, z);
      if (to === cell || !surface.isWalkable(to) || !surface.clearLine(cell, to)) continue;
      moves.setTarget(prey.slot, to);
      return true;
    }
    return false;
  }

  /** Within the patch, off its edge, and not in the ants' doorway. */
  #roomAt(x: number, z: number): boolean {
    const { entrance } = this.#places;
    const clear = this.#balance.ground.entranceClearMm;
    return !this.#atEdge(x, z) && Math.hypot(x - entrance.x, z - entrance.z) >= clear;
  }

  #atEdge(x: number, z: number): boolean {
    const half = this.#places.halfMm - this.#balance.ground.edgeMarginMm;
    return Math.abs(x) > half || Math.abs(z) > half;
  }

  /** A free cell anywhere in the garden (its way in when none was found). */
  #anywhere(prey: Prey, rng: Rng): number {
    const half = this.#places.halfMm - this.#balance.ground.edgeMarginMm;
    for (let attempt = 0; attempt < this.#balance.ground.attempts; attempt++) {
      const x = (rng.float() * 2 - 1) * half;
      const z = (rng.float() * 2 - 1) * half;
      if (!this.#roomAt(x, z)) continue;
      const cell = this.#places.surface.nearestWalkable(x, z, RESEAT_SEARCH_CELLS);
      if (cell >= 0) return cell;
    }
    return prey.entryCell;
  }

  /** The stream of the insect's next decision. */
  #turn(prey: Prey): Rng {
    const seed = fnvWord(fnvWord(FNV_START ^ TURN_SALT, this.#seed), prey.id);
    return new SeededRng(mix32(fnvWord(seed, prey.turns++)));
  }
}

/** The spider stands at its meal, and its ground when a squad sets on it (MS-11). */
function stands(prey: Prey, worldMs: number): boolean {
  if (prey.kind !== 'spider' || prey.bolting) return false;
  return prey.harried || worldMs < prey.mealUntil;
}

/** The garden's middle: where an insect at the edge turns to. */
const INWARD = { x: 0, z: 0 } as const;

/** The aphids' cell this insect goes to: always the same one. */
function aphidCell(prey: Prey, cells: readonly number[]): number {
  return cells[Math.floor(prey.id / 16) % cells.length] ?? 0;
}

/** Whether `prey` looks round in the step to `simMs`: each at its own moment of the period. */
function looksNow(prey: Prey, simMs: number, dtMs: number, periodMs: number): boolean {
  const offset = (prey.id * 37) % periodMs;
  return Math.floor((simMs + offset) / periodMs) !== Math.floor((simMs - dtMs + offset) / periodMs);
}
