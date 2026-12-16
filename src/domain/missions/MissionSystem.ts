import type { EventSink } from '../core/DomainEvent';
import { MS_PER_MINUTE } from '../core/units';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { FoodKind } from '../world/FoodItem';
import type { FoodSpawner } from '../world/FoodSpawner';
import { spareFoodId } from '../world/foodCommandHandlers';
import { type MissionBalance, type MissionDefinition, type MissionTask, rewardOf } from './Mission';
import { MISSION_STREAM, type MissionDealer } from './MissionDealer';
import type { MissionLog, MissionSlot } from './MissionLog';

export interface MissionParts {
  readonly dealer: MissionDealer;
  readonly balance: MissionBalance;
  readonly spawner: FoodSpawner;
  readonly foodSlotMs: number;
  /** Where the garden's plants stand, by their index. */
  readonly plants: readonly ({ readonly x: number; readonly z: number } | undefined)[];
}

/**
 * Looks after the missions every second (MS-22a, ADR-0068): times the ones that ask for a
 * lasting state, gives the reward of those done, and deals new ones when their time has come.
 * The same live and in a catch-up: the colony does not hunt by itself while the player is away,
 * but a squad left on guard does its time, and an empty place is filled.
 */
export class MissionSystem implements SimSystem {
  readonly id = 'missions';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #parts: MissionParts;

  constructor(parts: MissionParts) {
    this.#parts = parts;
  }

  update({ state, events }: SystemContext): void {
    const log = state.missions;
    if (!log || !state.colony || state.colony.population.size === 0) return;
    const { dealer } = this.#parts;
    for (let slot = 0; slot < log.slots.length; slot++) {
      const place = log.slots[slot];
      if (!place || place.id === null) continue;
      const entry = dealer.definition(place.id);
      const count = this.#timed(state, log, slot, place, entry);
      if (count >= entry.goal) this.#finish(state, log, slot, entry, events);
    }
    dealer.deal(state, log, state.rng.stream(MISSION_STREAM));
  }

  /** How far the mission is now; one that asks for a lasting state is timed here. */
  #timed(
    state: SimState,
    log: MissionLog,
    slot: number,
    place: MissionSlot,
    { task, goal }: MissionDefinition,
  ): number {
    if (task.by !== 'squadsOut' && task.by !== 'guard') return place.count;
    const now = state.clock.worldMs;
    const since = this.#lasts(state, task) ? (place.since ?? now) : null;
    const minutes = since === null ? 0 : Math.floor((now - since) / MS_PER_MINUTE);
    const count = Math.min(goal, minutes);
    log.move(slot, count, since);
    return count;
  }

  /** Whether the state `task` asks for holds now. */
  #lasts(state: SimState, task: MissionTask): boolean {
    const squads = state.squads?.list ?? [];
    if (task.by === 'squadsOut') return squads.length >= task.squads;
    if (task.by !== 'guard') return false;
    for (const { order } of squads) {
      if (order.item !== null || order.prey !== null) continue;
      if (!task.aphids || this.#byAphids(state, order)) return true;
    }
    return false;
  }

  /** Whether a plant with the colony's aphids stands within the guarded circle. */
  #byAphids(
    state: SimState,
    order: { readonly x: number; readonly z: number; readonly radiusMm: number },
  ): boolean {
    for (const herd of state.aphids?.colonies ?? []) {
      const plant = this.#parts.plants[herd.plant];
      if (!herd.known || !plant) continue;
      if (Math.hypot(plant.x - order.x, plant.z - order.z) <= order.radiusMm) return true;
    }
    return false;
  }

  /** Gives the reward; without room for its food the mission waits for the next look. */
  #finish(
    state: SimState,
    log: MissionLog,
    slot: number,
    entry: MissionDefinition,
    events: EventSink,
  ): void {
    const { balance } = this.#parts;
    const projects = state.colony?.projects;
    if (!projects) return;
    const reward = rewardOf(entry, projects, balance);
    if (reward.give === 'points') log.earn(reward.points);
    else if (!this.#drop(state, reward.food, events)) return;
    const now = state.clock.worldMs;
    log.finish(slot, now, now + balance.refillMs);
  }

  /** A piece of `kind` turns up near the nest; false when there was no room for it. */
  #drop(state: SimState, kind: FoodKind, events: EventSink): boolean {
    const { spawner, foodSlotMs } = this.#parts;
    const { food, clock } = state;
    if (!food) return false;
    const id = spareFoodId(food, clock.worldMs, foodSlotMs);
    if (id < 0) return false;
    const item = spawner.drop(kind, id, clock.worldMs, state.rng.stream(MISSION_STREAM));
    if (!item) return false;
    food.add(item);
    // The reward is the player's: shown at once, though the ants have yet to find it (MS-04).
    state.sight?.seeFood(id);
    events.emit({ type: 'FoodAppeared', id, kind });
    return true;
  }
}
