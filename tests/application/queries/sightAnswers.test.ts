import { SightAnswers } from '@application/queries/sightAnswers';
import { SIGHT_BALANCE } from '@content/balance/sight';
import type { Simulation } from '@domain/sim/Simulation';
import { FoodItem } from '@domain/world/FoodItem';
import { GardenSight } from '@domain/world/GardenSight';
import { SurfaceFood } from '@domain/world/SurfaceFood';
import { describe, expect, it } from 'vitest';

const HALF = 250;
const MINUTE = 60_000;
const NOW = 500 * 60 * MINUTE;

const item = (id: number, x: number, z: number) => ({
  id,
  kind: 'seeds',
  scale: 1,
  x,
  z,
  yaw: 0,
  spoiled: false,
  leftShare: 1,
});

function setup() {
  const sight = new GardenSight(HALF, SIGHT_BALANCE);
  sight.begin(0, 0, NOW);
  const clock = { worldMs: NOW };
  const aphids = {
    version: 3,
    colonies: [
      { plant: 0, shown: 10, eggs: 0, honeydewMg: 0, known: true },
      { plant: 1, shown: 10, eggs: 0, honeydewMg: 0, known: true },
    ],
  };
  const sim = {
    sight,
    clock,
    food: { version: 1, items: [item(1, 20, 0), item(2, 200, 200), item(3, -200, 200)] },
    aphids,
  } as unknown as Simulation;
  return { sim, sight, clock, answers: new SightAnswers() };
}

describe('SightAnswers (M5-02b)', () => {
  it('tells the explored squares, and which are in sight', () => {
    const { sim, sight, clock, answers } = setup();
    const ground = answers.ground(sim);
    const near = sight.squareAt(0, 0);
    const far = sight.squareAt(200, 200);
    expect([ground?.explored[near], ground?.explored[far]]).toEqual([1, 0]);
    expect(ground?.clear[near]).toBe(1);
    clock.worldMs = NOW + SIGHT_BALANCE.fadeMs;
    const later = answers.ground(sim);
    expect([later?.explored[near], later?.clear[near]]).toEqual([1, 0]);
  });

  it('shows the food in sight, and the food the colony knows of, but not the rest', () => {
    const { sim, sight, clock, answers } = setup();
    sight.seeFood(3);
    expect(answers.food(sim)?.items.map(({ id }) => id)).toEqual([1, 3]);
    // Under the faint fog the near piece is gone too; the known one stays.
    clock.worldMs = NOW + SIGHT_BALANCE.fadeMs;
    expect(answers.food(sim)?.items.map(({ id }) => id)).toEqual([3]);
  });

  it('marks the aphids seen only on plants whose foot is in sight, in a new version', () => {
    const { sim, clock, answers } = setup();
    const seats = [new Float32Array([10, 5, 10, 0, 0, 0, 1]), new Float32Array([200, 5, 200])];
    const first = answers.aphids(sim, seats, null);
    expect(first?.colonies.map(({ seen }) => seen)).toEqual([true, false]);
    clock.worldMs = NOW + SIGHT_BALANCE.fadeMs;
    const later = answers.aphids(sim, seats, null);
    expect(later?.colonies.map(({ seen }) => seen)).toEqual([false, false]);
    expect(later?.version).not.toBe(first?.version);
  });
});

describe('the 20 m forest in sight (M7-02c3)', () => {
  it('tells the regions by level, and shows food there only while ants are near', () => {
    const { sim, clock, answers } = setup();
    const shape = { sizeMm: 3_000, innerMm: 500, regionMm: 500 };
    const sight = new GardenSight(HALF, SIGHT_BALANCE, null, shape);
    const world = { ...sim, sight, clock } as unknown as Simulation;
    Object.assign(world.food as object, { items: [item(1, 1_200, 0), item(2, -1_200, 0)] });
    sight.far?.walk(1_200, 0, NOW);
    const region = sight.far?.regionAt(1_200, 0) ?? -1;
    const first = answers.ground(world)?.far;
    expect(first?.levels[region]).toBe(2);
    expect(answers.food(world)?.items.map(({ id }) => id)).toEqual([1]);
    const version = first?.version;
    clock.worldMs = NOW + SIGHT_BALANCE.fadeMs;
    const later = answers.ground(world)?.far;
    expect(later?.levels[region]).toBe(1);
    expect(later?.version).not.toBe(version);
    expect(answers.food(world)?.items).toEqual([]);
  });
});

describe('a piece of food in view, for its card (M5-02e)', () => {
  it('tells what is left of all it held, and how long it keeps; nothing out of view', () => {
    const { sim, answers } = setup();
    const HOUR = 60 * MINUTE;
    const fly = new FoodItem({
      id: 1,
      kind: 'insect',
      scale: 1,
      x: 20,
      z: 0,
      yaw: 0,
      appearedAt: NOW - HOUR,
      freshUntil: NOW + 3 * HOUR,
      goneAt: NOW + 9 * HOUR,
      spoiled: false,
      sugarMg: 0,
      proteinMg: 4,
      waterMg: 0,
      takenMg: 0,
    });
    fly.take(1, { sugarMg: 0, proteinMg: 0, waterMg: 0, materialMg: 0 });
    const food = new SurfaceFood([fly, new FoodItem({ ...fly.data(), id: 2, x: 200, z: 200 })]);
    const seen = { ...sim, food } as unknown as Simulation;
    expect(answers.foodItem(seen, 1)).toEqual({
      id: 1,
      kind: 'insect',
      spoiled: false,
      rotting: false,
      left: { sugarMg: 0, proteinMg: 3, waterMg: 0 },
      whole: { sugarMg: 0, proteinMg: 4, waterMg: 0 },
      freshForMs: 3 * HOUR,
      goneInMs: 9 * HOUR,
    });
    expect(answers.foodItem(seen, 2)).toBeNull();
    expect(answers.foodItem(seen, 9)).toBeNull();
  });
});
