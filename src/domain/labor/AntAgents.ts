import { type Ant, CASTES, type Caste } from '../colony/Ant';
import { BROOD_STAGES } from '../colony/Brood';
import type { Colony } from '../colony/Colony';
import type { Hashable, StateHasher } from '../core/StateHasher';
import { FOOD_KINDS, type FoodKind, isFoodKind } from '../world/FoodItem';

export const TASKS = [
  'nest',
  'scout',
  'haul',
  'tend',
  'clean',
  'nurse',
  'leave',
  'dig',
  'rally',
] as const;
/**
 * What an ant works at (docs/ARCHITECTURE.md "NPC-hangyák"): inside, scouting, hauling a
 * piece of food home, tending a plant's aphids for honeydew (M1-07), carrying the nest's
 * waste and its dead out to the midden (M1-10, M2-03), or nursing the young and the queen
 * (M2-02). A very old ant of a game where nobody dies leaves the garden for good (M2-03). A
 * digger digs the places the player marked and carries the soil out (M3-01). An ant the player
 * called to a rally goes there, and hauls the food it finds there (MS-05).
 */
export type Task = (typeof TASKS)[number];
export const TASK_NEST = 0;
export const TASK_SCOUT = 1;
export const TASK_HAUL = 2;
export const TASK_TEND = 3;
export const TASK_CLEAN = 4;
export const TASK_NURSE = 5;
export const TASK_LEAVE = 6;
export const TASK_DIG = 7;
export const TASK_RALLY = 8;

export const STEPS = [
  'wander',
  'patrol',
  'toFood',
  'approach',
  'take',
  'toStore',
  'unload',
  'return',
  'toAphids',
  'tend',
  'toWaste',
  'pickWaste',
  'toMidden',
  'dump',
  'doze',
  'toPantry',
  'fill',
  'toBrood',
  'feed',
  'toQueen',
  'feedQueen',
  'fetchBrood',
  'pickBrood',
  'carryBrood',
  'dropBrood',
  'leave',
  'carryAphid',
  'placeAphid',
  'toDig',
  'digSoil',
  'toMound',
  'dropSoil',
  'toBarnSoil',
  'takeBarnSoil',
  'carryBarnSoil',
  'placeBarnSoil',
  'toRally',
] as const;
/**
 * Where an ant is in its task: the actions of docs/ARCHITECTURE.md "NPC-hangyák" (`MoveTo`,
 * `PickUp`, `Drop`, `Tend`, `Wait`) as the steps of a trip. Hauling is toFood → approach →
 * take → toStore → unload; tending is toAphids → tend → toStore → unload; cleaning is
 * toWaste → pickWaste → toMidden → dump (M1-10); scouting is patrol (… the steps of a trip,
 * when it finds food or aphids) → return. In the nest an ant wanders, and dozes at night
 * (M1-12). A nurse (M2-02) fills its crop in the store chamber and feeds the larvae or the
 * queen: toPantry → fill → toBrood → feed, or toQueen → feedQueen; or it carries the young to
 * the chamber that suits them: fetchBrood → pickBrood → carryBrood → dropBrood. An ant that
 * leaves for good walks to the garden's edge (leave, M2-03). A tender carries an aphid to a new
 * plant: carryAphid → placeAphid (M2-08c). One on its way out takes a pellet along for the
 * aphids' barn: toBarnSoil → takeBarnSoil → carryBarnSoil → placeBarnSoil → tend (M3-02b).
 * One called to a rally walks to its place: toRally (MS-05).
 */
export type Step = (typeof STEPS)[number];
export const STEP_WANDER = 0;
export const STEP_PATROL = 1;
export const STEP_TO_FOOD = 2;
export const STEP_APPROACH = 3;
export const STEP_TAKE = 4;
export const STEP_TO_STORE = 5;
export const STEP_UNLOAD = 6;
export const STEP_RETURN = 7;
export const STEP_TO_APHIDS = 8;
export const STEP_TEND = 9;
export const STEP_TO_WASTE = 10;
export const STEP_PICK_WASTE = 11;
export const STEP_TO_MIDDEN = 12;
export const STEP_DUMP = 13;
/** A long rest in the nest at night or in the midday rest (M1-12). */
export const STEP_DOZE = 14;
/** Nursing (M2-02): to the store chamber, and drawing food from the stores into the crop. */
export const STEP_TO_PANTRY = 15;
export const STEP_FILL = 16;
/** To the young, to feed them. */
export const STEP_TO_BROOD = 17;
/** Feeding the larvae (and licking the eggs and cocoons clean). */
export const STEP_FEED = 18;
export const STEP_TO_QUEEN = 19;
export const STEP_FEED_QUEEN = 20;
/** Carrying the young to the chamber that suits their stage. */
export const STEP_FETCH_BROOD = 21;
export const STEP_PICK_BROOD = 22;
export const STEP_CARRY_BROOD = 23;
export const STEP_DROP_BROOD = 24;
/** On its way out of the garden for good (M2-03). */
export const STEP_LEAVE = 25;
/** Carrying an aphid to a new plant, and putting it down there (M2-08c). */
export const STEP_CARRY_APHID = 26;
export const STEP_PLACE_APHID = 27;
/** Digging (M3-01): to the front of the marked place, a pellet dug, out to the entrance, dropped. */
export const STEP_TO_DIG = 28;
export const STEP_DIG_SOIL = 29;
export const STEP_TO_MOUND = 30;
export const STEP_DROP_SOIL = 31;
/** The aphid barn (M3-02b): to the mound for a pellet, up to the aphids with it, put on. */
export const STEP_TO_BARN_SOIL = 32;
export const STEP_TAKE_BARN_SOIL = 33;
export const STEP_CARRY_BARN_SOIL = 34;
export const STEP_PLACE_BARN_SOIL = 35;
export const STEP_TO_RALLY = 36;

export const AGENT_STATES = ['idle', 'moving', 'working', 'resting'] as const;
/** The four-state machine that carries out the steps. Idle ants choose what to do next. */
export type AgentState = (typeof AGENT_STATES)[number];
export const STATE_IDLE = 0;
export const STATE_MOVING = 1;
export const STATE_WORKING = 2;
export const STATE_RESTING = 3;

/**
 * What an ant carries, per ant: sugar, protein and water (mg; water from M1-09), and waste:
 * the inedible part of a bite, or the nest's waste a cleaner takes out (M1-10).
 */
export const CARRY_STRIDE = 4;
export const CARRY_SUGAR = 0;
export const CARRY_PROTEIN = 1;
export const CARRY_WATER = 2;
export const CARRY_WASTE = 3;

/** `carryKind` of an ant that carries nothing. */
export const CARRY_NOTHING = 0;

/**
 * What an ant can carry: a kind of food, the nest's waste (M1-10), a dead nestmate (M2-03), an
 * aphid on its way to a new plant (M2-08c), a pellet of soil (M3-01), or
 * a young ant of a stage (M2-02: a nurse carries eggs in a packet, a larva or a pupa one at a
 * time). The young stay last (`broodCarryCode`); the save holds the kind by name.
 */
export const CARRY_KINDS = [
  ...FOOD_KINDS,
  'waste',
  'corpse',
  'aphid',
  'soil',
  ...BROOD_STAGES,
] as const;
export type CarryKind = (typeof CARRY_KINDS)[number];

export function isCarryKind(value: unknown): value is CarryKind {
  return typeof value === 'string' && (CARRY_KINDS as readonly string[]).includes(value);
}

/** The carry byte of what an ant carries: its place in CARRY_KINDS, plus one. */
export function carryCode(kind: CarryKind): number {
  return CARRY_KINDS.indexOf(kind) + 1;
}

/** The carry byte of the nest's waste. */
export const CARRY_WASTE_CODE = carryCode('waste');
/** The carry byte of a dead nestmate (M2-03); its mass rides as waste. */
export const CARRY_CORPSE_CODE = carryCode('corpse');
/** The carry byte of a pellet of soil (M3-01). */
export const CARRY_SOIL_CODE = carryCode('soil');

/** What lies behind a carry byte, or null. */
export function carriedKind(code: number): CarryKind | null {
  return code > 0 ? (CARRY_KINDS[code - 1] ?? null) : null;
}

/** The kind of food behind a carry byte; null for nothing, waste or the young. */
export function carriedFood(code: number): FoodKind | null {
  const kind = carriedKind(code);
  return kind !== null && isFoodKind(kind) ? kind : null;
}

/** The carry byte of a young ant at `stage` (STAGE_*). */
export function broodCarryCode(stage: number): number {
  return CARRY_KINDS.length - BROOD_STAGES.length + stage + 1;
}

/** The stage (STAGE_*) of the young ant behind a carry byte, or −1. */
export function carriedStage(code: number): number {
  const stage = code - 1 - (CARRY_KINDS.length - BROOD_STAGES.length);
  return stage >= 0 && stage < BROOD_STAGES.length ? stage : -1;
}

/**
 * What each of the colony's ants is doing (M1-06): its task, its step in it, the machine's
 * state and timer, its job and the food it goes for, and what it carries. Slots are fixed:
 * slot i is the same ant as Locomotion's slot i. Structure of arrays; the tick allocates
 * nothing.
 */
export class AntAgents implements Hashable {
  /** Ants now; grows as workers hatch (M2-01), up to `capacity`. */
  count: number;
  /** Slots the arrays were made with. */
  readonly capacity: number;
  readonly ids: Uint32Array;
  /** CASTES index. */
  readonly castes: Uint8Array;
  /** Biological time of hatching, for the age curve of the division of labour. */
  readonly bornAt: Float64Array;
  readonly task: Uint8Array;
  readonly step: Uint8Array;
  readonly state: Uint8Array;
  /** Work or rest left (ms of motion time). */
  readonly timerMs: Float64Array;
  /** The job it holds a place on, or −1. */
  readonly job: Int32Array;
  /** The food item it goes for or works at, or the plant whose aphids it tends; or −1. */
  readonly item: Int32Array;
  /** What it carries home: `carryCode(kind)`, or CARRY_NOTHING. */
  readonly carryKind: Uint8Array;
  /** Sugar, protein, water and waste it carries (mg), `CARRY_STRIDE` per ant. */
  readonly carry: Float64Array;
  /** When its current trip began (motion time, ms). */
  readonly tripStart: Float64Array;
  /** Waypoints left on a scout's patrol. */
  readonly patrolLeft: Uint8Array;
  /** The colony's ant in each slot (M2-03): its life story is written as it works. */
  readonly ants: Ant[] = [];

  /** `capacity`: room for the colony to grow into (M2-01); at least its ants now. */
  constructor(colony: Colony, capacity = colony.population.size) {
    const ants = colony.population.agents;
    const count = Math.max(ants.length, capacity);
    this.count = 0;
    this.capacity = count;
    this.ids = new Uint32Array(count);
    this.castes = new Uint8Array(count);
    this.bornAt = new Float64Array(count);
    this.task = new Uint8Array(count);
    this.step = new Uint8Array(count);
    this.state = new Uint8Array(count);
    this.timerMs = new Float64Array(count);
    this.job = new Int32Array(count).fill(-1);
    this.item = new Int32Array(count).fill(-1);
    this.carryKind = new Uint8Array(count);
    this.carry = new Float64Array(count * CARRY_STRIDE);
    this.tripStart = new Float64Array(count);
    this.patrolLeft = new Uint8Array(count);
    for (const ant of ants) this.adopt(ant);
  }

  /**
   * Gives `ant` the next slot (a newly hatched worker, M2-01): idle, holding nothing. Returns
   * the slot; throws when the arrays are full.
   */
  adopt(ant: Ant): number {
    const i = this.count;
    if (i >= this.capacity) throw new RangeError('No slot left for another ant');
    this.ids[i] = ant.id;
    this.castes[i] = CASTES.indexOf(ant.caste);
    this.bornAt[i] = ant.bornAt;
    this.task[i] = 0;
    this.step[i] = 0;
    this.state[i] = 0;
    this.timerMs[i] = 0;
    this.job[i] = -1;
    this.item[i] = -1;
    this.tripStart[i] = 0;
    this.patrolLeft[i] = 0;
    this.dropLoad(i);
    this.ants[i] = ant;
    this.count = i + 1;
    return i;
  }

  /**
   * Frees slot `i` (its ant died or left, M2-03): the ants after it move down a slot, in
   * their order, as the population's do. The movement's slots follow (`removeSlot`).
   */
  remove(i: number): void {
    const n = this.count;
    if (i < 0 || i >= n) throw new RangeError(`No ant in slot ${i}`);
    for (const array of [this.ids, this.castes, this.bornAt, this.task, this.step, this.state]) {
      array.copyWithin(i, i + 1, n);
    }
    for (const array of [this.timerMs, this.job, this.item, this.carryKind, this.tripStart]) {
      array.copyWithin(i, i + 1, n);
    }
    this.patrolLeft.copyWithin(i, i + 1, n);
    this.carry.copyWithin(i * CARRY_STRIDE, (i + 1) * CARRY_STRIDE, n * CARRY_STRIDE);
    this.ants.splice(i, 1);
    this.count = n - 1;
  }

  caste(i: number): Caste {
    return CASTES[this.castes[i] ?? 0] ?? 'worker';
  }

  /** The slot of ant `id`, or −1 (a scan: asked for one ant at a time). */
  indexOf(id: number): number {
    for (let i = 0; i < this.count; i++) {
      if (this.ids[i] === id) return i;
    }
    return -1;
  }

  carriedMg(i: number): number {
    const at = i * CARRY_STRIDE;
    return (
      (this.carry[at + CARRY_SUGAR] ?? 0) +
      (this.carry[at + CARRY_PROTEIN] ?? 0) +
      (this.carry[at + CARRY_WATER] ?? 0) +
      (this.carry[at + CARRY_WASTE] ?? 0)
    );
  }

  /** How many ants are at `task` now. */
  countTask(task: number): number {
    let n = 0;
    for (let i = 0; i < this.count; i++) {
      if (this.task[i] === task) n++;
    }
    return n;
  }

  /** How many ants are at step `step`, or `also` (M2-08c: the aphids on their way). */
  countSteps(step: number, also: number): number {
    let n = 0;
    for (let i = 0; i < this.count; i++) {
      const at = this.step[i];
      if (at === step || at === also) n++;
    }
    return n;
  }

  /** How many scouts are on their way up to plant `plant`'s aphids, or back with the news. */
  findersAt(plant: number): number {
    let n = 0;
    for (let i = 0; i < this.count; i++) {
      if (this.task[i] === TASK_TEND && this.job[i] === -1 && this.item[i] === plant) n++;
    }
    return n;
  }

  /** How many ants stand tending the aphids on garden plant `plant` now (`AphidTending`). */
  tendersAt(plant: number): number {
    let n = 0;
    for (let i = 0; i < this.count; i++) {
      if (this.task[i] === TASK_TEND && this.step[i] === STEP_TEND && this.item[i] === plant) n++;
    }
    return n;
  }

  dropLoad(i: number): void {
    this.carryKind[i] = CARRY_NOTHING;
    this.carry.fill(0, i * CARRY_STRIDE, (i + 1) * CARRY_STRIDE);
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.count);
    for (let i = 0; i < this.count; i++) {
      hasher
        .uint32(this.ids[i] ?? 0)
        .uint32(this.task[i] ?? 0)
        .uint32(this.step[i] ?? 0)
        .uint32(this.state[i] ?? 0)
        .float64(this.timerMs[i] ?? 0)
        .float64(this.job[i] ?? -1)
        .float64(this.item[i] ?? -1)
        .uint32(this.carryKind[i] ?? 0)
        .float64(this.carry[i * CARRY_STRIDE + CARRY_SUGAR] ?? 0)
        .float64(this.carry[i * CARRY_STRIDE + CARRY_PROTEIN] ?? 0)
        .float64(this.carry[i * CARRY_STRIDE + CARRY_WATER] ?? 0)
        .float64(this.carry[i * CARRY_STRIDE + CARRY_WASTE] ?? 0)
        .float64(this.tripStart[i] ?? 0)
        .uint32(this.patrolLeft[i] ?? 0);
    }
  }
}
