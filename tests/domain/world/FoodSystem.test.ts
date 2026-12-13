import { FOOD_BALANCE } from '@content/balance/food';
import { StateHasher } from '@domain/core/StateHasher';
import { bioMs, epochMs, MS_PER_DAY, MS_PER_HOUR, simMs } from '@domain/core/units';
import type { SimState } from '@domain/sim/SimState';
import type { SystemContext } from '@domain/sim/SimSystem';
import { FoodSpawner } from '@domain/world/FoodSpawner';
import { FoodSystem } from '@domain/world/FoodSystem';
import { SurfaceFood } from '@domain/world/SurfaceFood';
import { describe, expect, it } from 'vitest';
import { foodSystem, GROUND } from '../../support/foodFixtures';
import { createState, RecordingSink } from '../../support/testSimulation';

const SLOT_MS = FOOD_BALANCE.slotMs;
/** A garden time inside a slot, not on its edge. */
const T0 = 1_800_000_123_456;

/** A garden whose food system runs at the garden times the test asks for. */
function garden(seed = 7, system: FoodSystem = foodSystem(seed)) {
  const food = new SurfaceFood();
  const state: SimState = { ...createState(seed), food };
  const sink = new RecordingSink();
  const context: SystemContext = {
    state,
    events: sink,
    tick: 0,
    simMs: simMs(0),
    bioMs: bioMs(0),
    wallMs: epochMs(0),
    dtSim: simMs(0),
    dtBio: bioMs(0),
  };
  /** Runs the system at garden time `t` (the wall time, with no accelerator). */
  const at = (t: number) => {
    state.clock.advance(simMs(20), 1, epochMs(t));
    system.update(context);
  };
  return { food, sink, at };
}

function hashOf(food: SurfaceFood): number {
  return new StateHasher().add(food).digest();
}

describe('FoodSystem', () => {
  it('starts a new garden with the slot it is in, with nothing from before', () => {
    const { food, at } = garden();
    at(T0);
    expect(food.items).toEqual([]);
    expect(food.lastSlot).toBe(Math.floor(T0 / SLOT_MS) - 1);
  });

  it('leaves the same food in the same places live, in one long step and across a gap', () => {
    const end = T0 + 2 * MS_PER_DAY;
    const live = garden(42);
    for (let t = T0; t < end; t += 10_000) live.at(t);
    live.at(end);

    const long = garden(42);
    long.at(T0);
    long.at(end);

    const gap = garden(42);
    for (let t = T0; t < T0 + 6 * MS_PER_HOUR; t += 60_000) gap.at(t);
    for (let t = end - MS_PER_HOUR; t < end; t += 37_000) gap.at(t);
    gap.at(end);

    const items = live.food.items.map((item) => item.data());
    expect(items.length).toBeGreaterThan(8);
    expect(items.some((item) => item.spoiled)).toBe(true);
    expect(long.food.items.map((item) => item.data())).toEqual(items);
    expect(gap.food.items.map((item) => item.data())).toEqual(items);
    expect(hashOf(long.food)).toBe(hashOf(live.food));
    expect(hashOf(gap.food)).toBe(hashOf(live.food));
  });

  it('lets food spoil, then go, at its times, and says so', () => {
    const { food, sink, at } = garden(3);
    let t = T0;
    at(t);
    while (food.items.length === 0) {
      t += 60_000;
      at(t);
    }
    const item = food.items[0];
    if (!item) throw new Error('food expected');
    expect(sink.events).toContainEqual({ type: 'FoodAppeared', id: item.id, kind: item.kind });
    at(item.freshUntil - 1);
    expect(item.spoiled).toBe(false);
    const version = food.version;
    at(item.freshUntil);
    expect(item.spoiled).toBe(true);
    expect(food.version).toBeGreaterThan(version);
    expect(sink.events).toContainEqual({ type: 'FoodSpoiled', id: item.id, kind: item.kind });
    at(item.goneAt);
    expect(food.items).not.toContain(item);
    expect(sink.events).toContainEqual({
      type: 'FoodGone',
      id: item.id,
      kind: item.kind,
      spoiled: true,
    });
  });

  it('keeps about twenty pieces in the garden', () => {
    const { food, at } = garden(9);
    let total = 0;
    let samples = 0;
    for (let t = T0; t < T0 + 20 * MS_PER_DAY; t += MS_PER_HOUR) {
      at(t);
      if (t > T0 + MS_PER_DAY) {
        total += food.items.length;
        samples++;
      }
    }
    expect(total / samples).toBeGreaterThan(17);
    expect(total / samples).toBeLessThan(29);
  });

  it('skips slots whose food would be gone, so a long absence costs little', () => {
    let draws = 0;
    class CountingSpawner extends FoodSpawner {
      override draw(slot: number) {
        draws++;
        return super.draw(slot);
      }
    }
    const system = new FoodSystem(new CountingSpawner(1, GROUND, FOOD_BALANCE), FOOD_BALANCE);
    const { at } = garden(1, system);
    at(T0);
    at(T0 + 30 * MS_PER_DAY);
    let longest = 0;
    for (const kind of Object.values(FOOD_BALANCE.kinds)) {
      longest = Math.max(longest, kind.lastsHours);
    }
    expect(draws).toBe(Math.ceil((longest * MS_PER_HOUR) / SLOT_MS) + 1);
  });

  it('does nothing where there is no garden', () => {
    const system = foodSystem(1);
    const state = createState(1);
    state.clock.advance(simMs(20), 1, epochMs(T0));
    const sink = new RecordingSink();
    expect(() => system.update({ state, events: sink } as unknown as SystemContext)).not.toThrow();
    expect(sink.events).toEqual([]);
  });
});
