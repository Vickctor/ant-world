import { foodNews } from '../labor/brain/news';
import type { DemandPlanner } from '../labor/DemandPlanner';
import type { Shelter } from '../labor/Shelter';
import type { SystemContext } from '../sim/SimSystem';
import type { FoodKind } from './FoodItem';
import type { FoodSpawner } from './FoodSpawner';
import { spareFoodId } from './foodCommandHandlers';

export interface FoodLeaverParts {
  readonly spawner: Pick<FoodSpawner, 'leave'>;
  readonly planner: Pick<DemandPlanner, 'slotsFor'>;
  readonly shelter: Pick<Shelter, 'keepsIn'>;
  readonly foodSlotMs: number;
}

/** What an animal lets fall on the ground (MV-02, MV-05): food, which those outside learn of. */
export class FoodLeaver {
  readonly #parts: FoodLeaverParts;

  constructor(parts: FoodLeaverParts) {
    this.#parts = parts;
  }

  /** `share` of a whole `kind`, at garden time `at`. */
  leave(
    { state, events }: SystemContext,
    kind: FoodKind,
    place: { readonly x: number; readonly z: number; readonly yaw: number },
    at: number,
    share: number,
  ): void {
    const { spawner, planner, shelter, foodSlotMs } = this.#parts;
    const { food, labor, sight, clock } = state;
    const id = food ? spareFoodId(food, at, foodSlotMs) : -1;
    if (!food || id < 0) return;
    const item = spawner.leave(kind, id, place, at, share);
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
