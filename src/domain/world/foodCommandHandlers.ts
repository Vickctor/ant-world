import type { CommandHandlers } from '../sim/CommandHandler';
import { isFoodKind } from './FoodItem';
import type { FoodSpawner } from './FoodSpawner';
import { FOOD_IDS_PER_SLOT } from './foodSlots';
import type { SurfaceFood } from './SurfaceFood';

/**
 * Handlers of the garden's food commands. A debug drop takes a spare id of the slot that is
 * open now (the slot's own piece gets the first id when it closes; a rain drop whose id a
 * debug drop took stays away, M1-09), so ids stay unique and in time order; a slot has room
 * for seven drops.
 */
export function foodCommandHandlers(
  spawner: FoodSpawner,
  slotMs: number,
): Pick<CommandHandlers, 'DebugDropFood'> {
  return {
    DebugDropFood: {
      validate(state, command) {
        if (!isFoodKind(command.kind)) return 'invalid-value';
        const food = state.food;
        // Before the first step the garden's clock has not started.
        if (!food || state.clock.tick === 0) return 'no-change';
        return spareFoodId(food, state.clock.worldMs, slotMs) < 0 ? 'no-change' : null;
      },
      apply(state, command, events) {
        const food = state.food;
        if (!food) return;
        const now = state.clock.worldMs;
        const id = spareFoodId(food, now, slotMs);
        const item = spawner.drop(command.kind, id, now, state.rng.stream('debug'));
        if (!item) return;
        food.add(item);
        events.emit({ type: 'FoodAppeared', id: item.id, kind: item.kind });
      },
    },
  };
}

/**
 * A spare id of the food slot open at garden time `worldMs`, or −1: from its end, which only rain's
 * drops use, so that the slot's own pieces (`SLOT_IDS`) still find theirs free.
 */
export function spareFoodId(food: SurfaceFood, worldMs: number, slotMs: number): number {
  const base = Math.floor(worldMs / slotMs) * FOOD_IDS_PER_SLOT;
  for (let k = FOOD_IDS_PER_SLOT - 1; k > 0; k--) {
    if (!food.byId(base + k)) return base + k;
  }
  return -1;
}

/** Where there is no garden (the measurement scene): nothing to drop food on. */
export const NO_GARDEN_FOOD_HANDLERS: Pick<CommandHandlers, 'DebugDropFood'> = {
  DebugDropFood: {
    validate: (_state, command) => (isFoodKind(command.kind) ? 'no-change' : 'invalid-value'),
    apply: () => {},
  },
};
