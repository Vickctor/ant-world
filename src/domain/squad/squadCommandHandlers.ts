import {
  STATE_IDLE,
  STATE_MOVING,
  STATE_RESTING,
  STEP_STALK,
  STEP_TO_RALLY,
  TASK_RALLY,
} from '../labor/AntAgents';
import type { CommandOf, RejectionCode } from '../sim/Command';
import type { CommandHandlers } from '../sim/CommandHandler';
import type { SimState } from '../sim/SimState';
import { type FoodItem, isMaterialKind } from '../world/FoodItem';
import { NOTHING_CARRIED, type Squad, type SquadOrder } from './Squad';
import type { SquadRecruits } from './SquadRecruits';

/** The squads' numbers (content/balance/directives.ts). */
export interface SquadRules {
  /** The most squads at a time. */
  readonly most: number;
  /** The circle around its place a squad keeps to (mm). */
  readonly radiusMm: number;
}

/** Where squads go (mm). */
export interface SquadGarden {
  readonly halfMm: number;
  /** The place itself, or the nearest on the shore when it is in the water (M9-01e). */
  dry?(x: number, z: number): { readonly x: number; readonly z: number };
}

/** The steps an ant leaves at once for a new order. */
const ON_THE_WAY: readonly number[] = [STEP_TO_RALLY, STEP_STALK];

type SquadCommands = Pick<
  CommandHandlers,
  'FormSquad' | 'SendSquad' | 'DisbandSquad' | 'SetSquadLeader'
>;
type Target = Pick<CommandOf<'SendSquad'>, 'x' | 'z' | 'foodId' | 'preyId'>;

/**
 * Handlers of the player's squads (MS-05b, ADR-0064): forming one from free ants, sending it to
 * a place of the garden or a piece of food, and disbanding it. An order in rain is kept until
 * the rain stops; one at night sets the squad off at once.
 */
export function squadCommandHandlers(
  rules: SquadRules,
  garden: SquadGarden,
  recruits: SquadRecruits,
): SquadCommands {
  return {
    FormSquad: {
      validate: (state, command) =>
        badCount(command.count) ??
        badTarget(state, command, garden.halfMm) ??
        noSquad(state, rules.most, recruits, isHunt(command)),
      apply(state, command) {
        const { squads } = state;
        const slot = squads?.freeSlot(rules.most) ?? null;
        const order = orderOf(state, command, rules.radiusMm, garden);
        const hunt = isHunt(command);
        const ants = order ? recruits.pickSquad(state, command.count, order.x, order.z, hunt) : [];
        if (!squads || slot === null || !order || ants.length === 0) return;
        const pursuit = { sent: ants.length, attacking: false, waitedMs: 0 };
        const fresh = { loads: 0, carried: NOTHING_CARRIED, leader: null };
        squads.form({ slot, ...order, ...pursuit, ants, ...fresh });
      },
    },
    SendSquad: {
      validate: (state, command) =>
        badTarget(state, command, garden.halfMm) ??
        (state.squads?.bySlot(command.slot) ? null : 'not-found'),
      apply(state, command) {
        const squad = state.squads?.bySlot(command.slot);
        const order = orderOf(state, command, rules.radiusMm, garden);
        if (!squad || !order) return;
        state.squads?.send(command.slot, order);
        turnRound(state, squad);
      },
    },
    SetSquadLeader: {
      validate: (state, { slot, antId }) => badLeader(state, slot, antId, recruits),
      apply(state, { slot, antId }) {
        const squad = state.squads?.bySlot(slot);
        if (squad) state.squads?.head(squad, antId);
      },
    },
    DisbandSquad: {
      validate: (state, { slot }) => (state.squads?.bySlot(slot) ? null : 'no-change'),
      apply(state, { slot }, events) {
        const squad = state.squads?.bySlot(slot);
        if (!squad) return;
        events.emit({ type: 'SquadEnded', slot, reason: 'disbanded', loads: squad.loads });
        state.squads?.end(squad);
      },
    },
  };
}

/** Sends `squad` after insect `preyId` at once; nothing when it is gone. */
export function sendAfter(state: SimState, squad: Squad, preyId: number, radiusMm: number): void {
  const spot = preySpot(state, preyId);
  if (!spot) return;
  const awake = state.day?.nightRest ?? false;
  state.squads?.send(squad.slot, { ...spot, radiusMm, item: null, awake });
  turnRound(state, squad);
}

function orderOf(
  state: SimState,
  target: Target,
  radiusMm: number,
  garden: SquadGarden,
): SquadOrder | null {
  const awake = state.day?.nightRest ?? false;
  if (isHunt(target)) {
    const prey = preySpot(state, target.preyId);
    return prey && { ...prey, radiusMm, item: null, awake };
  }
  const item = target.foodId === null ? null : state.food?.byId(target.foodId);
  if (item === undefined) return null;
  const place = garden.dry?.(target.x, target.z) ?? target;
  return {
    x: item?.x ?? place.x,
    z: item?.z ?? place.z,
    radiusMm,
    item: item?.id ?? null,
    prey: null,
    awake,
  };
}

function isHunt(target: Target): target is Target & { readonly preyId: number } {
  return target.preyId !== undefined && target.preyId !== null;
}

/** The insect `id` and where it is hunted; null when it is not in the garden. */
function preySpot(state: SimState, id: number) {
  const prey = state.prey?.byId(id);
  if (!prey) return null;
  const at = new Float32Array(3);
  state.prey?.spot(prey, at);
  return { prey: id, x: at[0] ?? 0, z: at[1] ?? 0 };
}

/** The squad's ants on the way to the old place, or waiting there, decide anew at once. */
function turnRound(state: SimState, squad: Squad): void {
  const agents = state.labor?.agents;
  if (!agents) return;
  for (const id of squad.ants) {
    const i = agents.indexOf(id);
    if (i < 0 || agents.task[i] !== TASK_RALLY || !ON_THE_WAY.includes(agents.step[i] ?? -1))
      continue;
    const doing = agents.state[i];
    if (doing === STATE_MOVING || doing === STATE_RESTING) agents.state[i] = STATE_IDLE;
  }
}

/** Only a living favourite worker who is free, or of this squad already, can lead (M10-04). */
function badLeader(
  state: SimState,
  slot: number,
  antId: number | null,
  recruits: SquadRecruits,
): RejectionCode | null {
  const squad = state.squads?.bySlot(slot);
  if (!squad) return 'not-found';
  if (antId === squad.leader) return 'no-change';
  if (antId === null) return null;
  const ant = state.colony?.population.byId(antId);
  if (!ant || ant.caste === 'queen' || !ant.favourite) return 'invalid-value';
  if (state.squads?.player(antId) === squad) return null;
  if (state.squads?.player(antId) || state.squads?.isHurt(antId)) return 'busy';
  if (state.trails?.has(antId)) return 'busy';
  return recruits.forSquad(state) === 0 ? 'no-free-ants' : null;
}

function badCount(count: number): RejectionCode | null {
  return Number.isInteger(count) && count >= 1 ? null : 'invalid-value';
}

function badQuarry(state: SimState, preyId: number): RejectionCode | null {
  const spot = preySpot(state, preyId);
  if (!spot) return 'not-found';
  return state.marks?.covers('avoid', spot.x, spot.z) ? 'avoided' : null;
}

function badTarget(state: SimState, target: Target, halfMm: number): RejectionCode | null {
  if (isHunt(target)) return badQuarry(state, target.preyId);
  const { x, z, foodId } = target;
  const food = foodId === null || Number.isInteger(foodId);
  if (!food || !Number.isFinite(x) || !Number.isFinite(z)) return 'invalid-value';
  if (Math.abs(x) > halfMm || Math.abs(z) > halfMm) return 'outside-garden';
  const item = foodId === null ? null : (state.food?.byId(foodId) ?? null);
  if (foodId !== null && (!item || item.spoiled || item.eaten)) return 'not-found';
  return (
    badMaterial(state, item) ??
    (state.marks?.covers('avoid', item?.x ?? x, item?.z ?? z) ? 'avoided' : null)
  );
}

/** A rare material is kept in the treasury (M5-05a): without one, nobody fetches it. */
function badMaterial(state: SimState, item: FoodItem | null): RejectionCode | null {
  if (!item || !isMaterialKind(item.kind)) return null;
  return (state.zones?.count('treasury') ?? 0) > 0 ? null : 'no-treasury';
}

function noSquad(
  state: SimState,
  most: number,
  recruits: SquadRecruits,
  hunt: boolean,
): RejectionCode | null {
  if (!state.squads) return 'no-change';
  if (state.squads.freeSlot(most) === null) return 'too-many';
  const able = hunt ? recruits.forHunt(state) : recruits.forSquad(state);
  return able === 0 ? 'no-free-ants' : null;
}

/** Where there is no colony (the measurement scene): nobody to send. */
export const NO_SQUAD_HANDLERS: SquadCommands = {
  FormSquad: { validate: () => 'no-change', apply: () => {} },
  SendSquad: { validate: () => 'no-change', apply: () => {} },
  DisbandSquad: { validate: () => 'no-change', apply: () => {} },
  SetSquadLeader: { validate: () => 'no-change', apply: () => {} },
};
