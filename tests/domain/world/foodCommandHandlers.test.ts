import { FOOD_BALANCE } from '@content/balance/food';
import { simMs } from '@domain/core/units';
import { BASE_STEP_MS } from '@domain/sim/timing';
import { FoodSpawner } from '@domain/world/FoodSpawner';
import { foodCommandHandlers, NO_GARDEN_FOOD_HANDLERS } from '@domain/world/foodCommandHandlers';
import { FOOD_IDS_PER_SLOT, SLOT_IDS } from '@domain/world/foodSlots';
import { SurfaceFood } from '@domain/world/SurfaceFood';
import { describe, expect, it } from 'vitest';
import { GROUND } from '../../support/foodFixtures';
import { createState, RecordingSink, wallAt } from '../../support/testSimulation';

const handlers = foodCommandHandlers(
  new FoodSpawner(1, GROUND, FOOD_BALANCE),
  FOOD_BALANCE.slotMs,
).DebugDropFood;

function started() {
  const state = { ...createState(1), food: new SurfaceFood() };
  state.clock.advance(simMs(BASE_STEP_MS), 1, wallAt(1));
  return state;
}

describe('DebugDropFood', () => {
  it('drops food with a spare id of the open slot, seven at most', () => {
    const state = started();
    const sink = new RecordingSink();
    const command = { type: 'DebugDropFood', kind: 'apple' } as const;
    const base = Math.floor(state.clock.worldMs / FOOD_BALANCE.slotMs) * FOOD_IDS_PER_SLOT;
    for (let k = 1; k < FOOD_IDS_PER_SLOT; k++) {
      expect(handlers.validate(state, command)).toBeNull();
      handlers.apply(state, command, sink);
    }
    expect(state.food.items.map((item) => item.id)).toEqual(
      [1, 2, 3, 4, 5, 6, 7].map((k) => base + k),
    );
    expect(sink.events.filter((e) => e.type === 'FoodAppeared')).toHaveLength(7);
    expect(handlers.validate(state, command)).toBe('no-change');
  });

  it("leaves the ids of the slot's own pieces for the last", () => {
    const state = started();
    handlers.apply(state, { type: 'DebugDropFood', kind: 'seeds' }, new RecordingSink());
    const id = state.food.items[0]?.id ?? 0;
    expect(Object.values(SLOT_IDS)).not.toContain(id % FOOD_IDS_PER_SLOT);
  });

  it('refuses an unknown kind, a game without a garden, and one that has not started', () => {
    const state = started();
    expect(handlers.validate(state, { type: 'DebugDropFood', kind: 'cake' as never })).toBe(
      'invalid-value',
    );
    expect(
      handlers.validate({ ...state, food: null }, { type: 'DebugDropFood', kind: 'seeds' }),
    ).toBe('no-change');
    expect(handlers.validate(createState(1), { type: 'DebugDropFood', kind: 'seeds' })).toBe(
      'no-change',
    );
    const none = NO_GARDEN_FOOD_HANDLERS.DebugDropFood;
    expect(none.validate(state, { type: 'DebugDropFood', kind: 'seeds' })).toBe('no-change');
  });
});
