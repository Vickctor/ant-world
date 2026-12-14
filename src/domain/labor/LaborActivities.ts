import type { ActivityKind, AntActivities, AntActivity } from '../agents/AntActivity';
import { BROOD_STAGES } from '../colony/Brood';
import type { VoxelGridView } from '../soil/VoxelGrid';
import type { FoodKind } from '../world/FoodItem';
import { REGION_NEST, type RegionId } from '../world/Region';
import type { SurfaceFood } from '../world/SurfaceFood';
import { type Zone, zoneAt } from '../world/Zone';
import type { AgentLabor } from './AgentLabor';
import {
  carriedFood,
  carriedStage,
  STATE_MOVING,
  STATE_WORKING,
  STEP_APPROACH,
  STEP_CARRY_BROOD,
  STEP_DOZE,
  STEP_DROP_BROOD,
  STEP_DUMP,
  STEP_FEED,
  STEP_FEED_QUEEN,
  STEP_FETCH_BROOD,
  STEP_FILL,
  STEP_PATROL,
  STEP_PICK_BROOD,
  STEP_PICK_WASTE,
  STEP_RETURN,
  STEP_TAKE,
  STEP_TEND,
  STEP_TO_APHIDS,
  STEP_TO_BROOD,
  STEP_TO_FOOD,
  STEP_TO_MIDDEN,
  STEP_TO_PANTRY,
  STEP_TO_QUEEN,
  STEP_TO_STORE,
  STEP_TO_WASTE,
  STEP_UNLOAD,
  TASK_CLEAN,
  TASK_NURSE,
  TASK_SCOUT,
  TASK_TEND,
} from './AntAgents';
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

  constructor(
    labor: ColonyLabor,
    live: AgentLabor,
    food: SurfaceFood,
    nest: VoxelGridView,
    zones: readonly Zone[],
  ) {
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
    const region = (moves.region[i] ?? 0) as RegionId;
    const tending = agents.task[i] === TASK_TEND;
    // A tender's item is its plant, not a piece of food.
    let food: FoodKind | null =
      carriedFood(agents.carryKind[i] ?? 0) ??
      (tending ? null : (this.#food.byId(agents.item[i] ?? -1)?.kind ?? null));
    const kind = this.#kind(i);
    if (
      kind === 'walking' ||
      kind === 'resting' ||
      kind === 'dozing' ||
      kind === 'scouting' ||
      agents.task[i] === TASK_CLEAN ||
      agents.task[i] === TASK_NURSE
    ) {
      food = null;
    }
    const stage = carriedStage(agents.carryKind[i] ?? 0);
    return {
      kind,
      region,
      chamber: region === REGION_NEST ? this.#chamberAt(moves.cell[i] ?? -1) : null,
      food,
      young: stage >= 0 ? (BROOD_STAGES[stage] ?? null) : null,
    };
  }

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
  #kind(i: number): ActivityKind {
    const { agents } = this.#labor;
    const step = agents.step[i];
    const state = agents.state[i];
    if (step === STEP_TO_FOOD || step === STEP_APPROACH) return 'toFood';
    if (step === STEP_TO_APHIDS) return 'toAphids';
    if (step === STEP_TEND) return 'tending';
    if (step === STEP_TAKE) return 'gathering';
    if (step === STEP_TO_STORE) return 'carrying';
    if (step === STEP_UNLOAD) return 'unloading';
    if (step === STEP_TO_WASTE) return 'toWaste';
    if (step === STEP_PICK_WASTE) return 'pickingWaste';
    if (step === STEP_TO_MIDDEN) return 'carryingWaste';
    if (step === STEP_DUMP) return 'dumping';
    if (step === STEP_DOZE) return 'dozing';
    if (step === STEP_TO_PANTRY) return 'toPantry';
    if (step === STEP_FILL) return 'filling';
    if (step === STEP_TO_BROOD) return 'toBrood';
    if (step === STEP_FEED) return 'feeding';
    if (step === STEP_TO_QUEEN) return 'toQueen';
    if (step === STEP_FEED_QUEEN) return 'feedingQueen';
    if (step === STEP_FETCH_BROOD) return 'fetchingBrood';
    if (step === STEP_PICK_BROOD) return 'pickingBrood';
    if (step === STEP_CARRY_BROOD) return 'carryingBrood';
    if (step === STEP_DROP_BROOD) return 'droppingBrood';
    if (agents.task[i] === TASK_SCOUT && (step === STEP_PATROL || step === STEP_RETURN)) {
      return state === STATE_MOVING || state === STATE_WORKING ? 'scouting' : 'resting';
    }
    return this.#live.isWalking(i) ? 'walking' : 'resting';
  }

  #chamberAt(cell: number): Zone['purpose'] | null {
    if (cell < 0) return null;
    const { sx, sy } = this.#nest;
    return zoneAt(this.#zones, cell % sx, Math.floor(cell / sx) % sy)?.purpose ?? null;
  }
}
