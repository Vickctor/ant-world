import { SightAnswers } from '@application/queries/sightAnswers';
import { SIGHT_BALANCE } from '@content/balance/sight';
import type { Simulation } from '@domain/sim/Simulation';
import { GardenSight } from '@domain/world/GardenSight';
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
