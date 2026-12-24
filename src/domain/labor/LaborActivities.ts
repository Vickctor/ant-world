import type { ActivityKind, AntActivities, AntActivity, AntWork } from '../agents/AntActivity';
import { BROOD_STAGES } from '../colony/Brood';
import type { VoxelGridView } from '../soil/VoxelGrid';
import type { FoodKind } from '../world/FoodItem';
import { inFar, REGION_NEST, REGION_SURFACE, type RegionId } from '../world/Region';
import type { SurfaceFood } from '../world/SurfaceFood';
import { type Zone, zoneAt } from '../world/Zone';
import type { AgentLabor } from './AgentLabor';
import {
  CARRY_CORPSE_CODE,
  carriedFood,
  carriedStage,
  looksForFood,
  STATE_MOVING,
  STATE_WORKING,
  STEP_APPROACH,
  STEP_CARRY_APHID,
  STEP_CARRY_BARN_SOIL,
  STEP_CARRY_BROOD,
  STEP_CARRY_BUILD_SOIL,
  STEP_CARRY_EGG_IN,
  STEP_CARRY_EGG_OUT,
  STEP_DIG_SOIL,
  STEP_DOZE,
  STEP_DROP_BROOD,
  STEP_DROP_DEPOT,
  STEP_DROP_EGG,
  STEP_DROP_SOIL,
  STEP_DUMP,
  STEP_FEED,
  STEP_FEED_QUEEN,
  STEP_FETCH_BROOD,
  STEP_FIGHT,
  STEP_FILL,
  STEP_LAY_TRAIL,
  STEP_LEAVE,
  STEP_PATROL,
  STEP_PICK_BROOD,
  STEP_PICK_WASTE,
  STEP_PLACE_APHID,
  STEP_PLACE_BARN_SOIL,
  STEP_PLACE_BUILD_SOIL,
  STEP_PLACE_EGG,
  STEP_RETURN,
  STEP_SEIZE,
  STEP_STALK,
  STEP_TAKE,
  STEP_TAKE_BARN_SOIL,
  STEP_TAKE_BUILD_SOIL,
  STEP_TEND,
  STEP_TO_APHIDS,
  STEP_TO_BARN_SOIL,
  STEP_TO_BROOD,
  STEP_TO_BUILD_SOIL,
  STEP_TO_DEPOT,
  STEP_TO_DIG,
  STEP_TO_FOOD,
  STEP_TO_MIDDEN,
  STEP_TO_MOUND,
  STEP_TO_PANTRY,
  STEP_TO_QUEEN,
  STEP_TO_RALLY,
  STEP_TO_STORE,
  STEP_TO_WASTE,
  STEP_UNLOAD,
  TASK_CLEAN,
  TASK_GUARD,
  TASK_NURSE,
  TASK_TEND,
} from './AntAgents';
import { TASKS, type Task } from './AntTask';
import type { ColonyLabor } from './ColonyLabor';

/**
 * What the colony's ants are doing (the ant card, M1-03, M1-06, M1-07): resting or walking
 * about inside, scouting, on a trip for food, tending aphids, or nursing (M2-02), with the
 * food's kind or the young one it carries, and the chamber it is in. Asked for one ant at a
 * time, so it may allocate.
 */
export class LaborActivities implements AntActivities {
  readonly #labor: ColonyLabor;
  readonly #live: AgentLabor;
  readonly #food: SurfaceFood;
  readonly #nest: VoxelGridView;
  readonly #zones: readonly Zone[];
  /** The 20 m forest's region (M7-02c2): an ant there is on the ground, as in the garden. */
  readonly #farRegion: number;

  constructor(
    labor: ColonyLabor,
    live: AgentLabor,
    food: SurfaceFood,
    nest: VoxelGridView,
    zones: readonly Zone[],
    farRegion = -1,
  ) {
    this.#farRegion = farRegion;
    this.#labor = labor;
    this.#live = live;
    this.#food = food;
    this.#nest = nest;
    this.#zones = zones;
  }

  activityOf(id: number): AntActivity | null {
    const { agents, moves } = this.#labor;
    const i = agents.indexOf(id);
    if (i < 0) return null;
    const at = (moves.region[i] ?? 0) as RegionId;
    const region = inFar(at, this.#farRegion) ? REGION_SURFACE : at;
    const tending = agents.task[i] === TASK_TEND;
    // A tender's item is its plant, not a piece of food.
    let food: FoodKind | null =
      carriedFood(agents.carryKind[i] ?? 0) ??
      (tending ? null : (this.#food.byId(agents.item[i] ?? -1)?.kind ?? null));
    const kind = this.#kind(i);
    const task = agents.task[i];
    if (FOODLESS.has(kind) || task === TASK_CLEAN || task === TASK_NURSE) food = null;
    const stage = carriedStage(agents.carryKind[i] ?? 0);
    return {
      kind,
      region,
      chamber: region === REGION_NEST ? this.#chamberAt(moves.cell[i] ?? -1) : null,
      food,
      young: stage >= 0 ? (BROOD_STAGES[stage] ?? null) : null,
      work: workOf(task),
    };
  }

  #kind(i: number): ActivityKind {
    const { agents } = this.#labor;
    const step = agents.step[i] ?? -1;
    // A cleaner going for a body, or carrying one out (M2-03).
    if (step === STEP_TO_WASTE && (agents.item[i] ?? -1) >= 0) return 'toCorpse';
    if (step === STEP_TO_MIDDEN && agents.carryKind[i] === CARRY_CORPSE_CODE) {
      return 'carryingCorpse';
    }
    const known = KIND_OF_STEP[step];
    if (known === 'rallying') return this.#rallying(i);
    if (known) return known;
    if (looksForFood(agents.task[i]) && (step === STEP_PATROL || step === STEP_RETURN)) {
      const state = agents.state[i];
      return state === STATE_MOVING || state === STATE_WORKING ? 'scouting' : 'resting';
    }
    return this.#live.isWalking(i) ? 'walking' : 'resting';
  }

  /** At its place: with the player's squad, or on guard (MS-10). */
  #rallying(i: number): ActivityKind {
    return this.#labor.agents.task[i] === TASK_GUARD ? 'guarding' : 'rallying';
  }

  #chamberAt(cell: number): Zone['purpose'] | null {
    if (cell < 0) return null;
    const { sx, sy } = this.#nest;
    return zoneAt(this.#zones, cell % sx, Math.floor(cell / sx) % sy)?.purpose ?? null;
  }
}

const WORK_OF_TASK: Readonly<Record<Task, AntWork | null>> = {
  nest: null,
  scout: 'scout',
  haul: 'forage',
  tend: 'tend',
  clean: 'clean',
  nurse: 'nurse',
  leave: null,
  dig: 'dig',
  rally: 'squad',
  search: 'forage',
  trail: null,
  guard: 'guard',
};

/** The work a task belongs to (M10-12). */
function workOf(task: number | undefined): AntWork | null {
  return WORK_OF_TASK[TASKS[task ?? 0] ?? 'nest'];
}

/** What has nothing to do with the food an ant last went for. */
const FOODLESS: ReadonlySet<ActivityKind> = new Set<ActivityKind>([
  'walking',
  'resting',
  'dozing',
  'scouting',
  'rallying',
  'guarding',
  'hunting',
  'fighting',
]);

/** What an ant on each step of a trip is doing; the steps of staying in and scouting are not here. */
const KIND_OF_STEP: Readonly<Partial<Record<number, ActivityKind>>> = {
  [STEP_TO_FOOD]: 'toFood',
  [STEP_APPROACH]: 'toFood',
  [STEP_TO_APHIDS]: 'toAphids',
  [STEP_TEND]: 'tending',
  [STEP_TAKE]: 'gathering',
  [STEP_TO_STORE]: 'carrying',
  [STEP_UNLOAD]: 'unloading',
  [STEP_TO_WASTE]: 'toWaste',
  [STEP_PICK_WASTE]: 'pickingWaste',
  [STEP_TO_MIDDEN]: 'carryingWaste',
  [STEP_DUMP]: 'dumping',
  [STEP_DOZE]: 'dozing',
  [STEP_TO_PANTRY]: 'toPantry',
  [STEP_FILL]: 'filling',
  [STEP_TO_BROOD]: 'toBrood',
  [STEP_FEED]: 'feeding',
  [STEP_TO_QUEEN]: 'toQueen',
  [STEP_FEED_QUEEN]: 'feedingQueen',
  [STEP_FETCH_BROOD]: 'fetchingBrood',
  [STEP_PICK_BROOD]: 'pickingBrood',
  [STEP_CARRY_BROOD]: 'carryingBrood',
  [STEP_DROP_BROOD]: 'droppingBrood',
  [STEP_LEAVE]: 'leaving',
  [STEP_CARRY_APHID]: 'carryingAphid',
  [STEP_CARRY_EGG_IN]: 'carryingEgg',
  [STEP_DROP_EGG]: 'carryingEgg',
  [STEP_CARRY_EGG_OUT]: 'returningEgg',
  [STEP_PLACE_EGG]: 'returningEgg',
  [STEP_PLACE_APHID]: 'placingAphid',
  [STEP_TO_DIG]: 'toDig',
  [STEP_DIG_SOIL]: 'digging',
  [STEP_TO_MOUND]: 'carryingSoil',
  [STEP_DROP_SOIL]: 'droppingSoil',
  [STEP_TO_BARN_SOIL]: 'toBarnSoil',
  [STEP_TAKE_BARN_SOIL]: 'toBarnSoil',
  [STEP_CARRY_BARN_SOIL]: 'carryingBarnSoil',
  [STEP_PLACE_BARN_SOIL]: 'buildingBarn',
  [STEP_TO_BUILD_SOIL]: 'toBuildSoil',
  [STEP_TAKE_BUILD_SOIL]: 'toBuildSoil',
  [STEP_CARRY_BUILD_SOIL]: 'carryingBuildSoil',
  [STEP_PLACE_BUILD_SOIL]: 'building',
  [STEP_TO_DEPOT]: 'toDepot',
  [STEP_DROP_DEPOT]: 'unloading',
  [STEP_TO_RALLY]: 'rallying',
  [STEP_STALK]: 'hunting',
  [STEP_SEIZE]: 'hunting',
  [STEP_FIGHT]: 'fighting',
  [STEP_LAY_TRAIL]: 'layingTrail',
};
