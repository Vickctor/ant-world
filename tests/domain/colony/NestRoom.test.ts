import { COLONY_ROOM } from '@content/balance/colony';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { NestRoom } from '@domain/colony/NestRoom';
import { buildNestGrid } from '@domain/soil/NestBlueprint';
import { describe, expect, it } from 'vitest';
import { MATERIALS } from '../../support/soilFixtures';

describe('NestRoom', () => {
  it('gives the starting nest room for about 450 ants and young', () => {
    const room = new NestRoom(buildNestGrid(NEST_SLICE, MATERIALS), COLONY_ROOM);
    expect(room.room).toBe(450);
  });

  it('is the game’s limit without a nest, and never more', () => {
    expect(new NestRoom(null, COLONY_ROOM).room).toBe(COLONY_ROOM.maxAnts);
    const roomy = new NestRoom(buildNestGrid(NEST_SLICE, MATERIALS), {
      ...COLONY_ROOM,
      ...{ cavityMm3PerAnt: 1, restMm3PerAnt: 1 },
    });
    expect(roomy.room).toBe(COLONY_ROOM.maxAnts);
  });

  it('gives more room with roomier chambers, asked at each look (M5-04)', () => {
    let factor = 1;
    const balance = { ...COLONY_ROOM, maxAnts: 10_000 };
    const room = new NestRoom(buildNestGrid(NEST_SLICE, MATERIALS), balance, () => factor);
    const plain = room.room;
    factor = 1.3;
    expect(room.room / plain).toBeCloseTo(1.3, 2);
  });

  it('slows the laying softly as the nest fills, to nothing when full', () => {
    const room = new NestRoom(null, { ...COLONY_ROOM, maxAnts: 200 });
    expect(room.layingFactor(0)).toBe(1);
    expect(room.layingFactor(100)).toBeCloseTo(0.75);
    expect(room.layingFactor(140)).toBeCloseTo(0.51);
    expect(room.layingFactor(180)).toBeCloseTo(0.19);
    expect(room.layingFactor(200)).toBe(0);
    expect(room.layingFactor(260)).toBe(0);
    expect(room.fill(260)).toBeCloseTo(1.3);
  });

  it('counts the room again when the soil changes', () => {
    const grid = buildNestGrid(NEST_SLICE, MATERIALS);
    const room = new NestRoom(grid, { ...COLONY_ROOM, maxAnts: 10_000 });
    const before = room.room;
    // Hollow out a block of 4 × 4 × 4 voxels: 512 mm³ more cavity.
    const air = MATERIALS.idOf('air');
    for (let x = 2; x < 6; x++)
      for (let y = 2; y < 6; y++) for (let z = 0; z < 4; z++) grid.set(grid.index(x, y, z), air);
    const more = 512 / COLONY_ROOM.cavityMm3PerAnt;
    expect(room.room - before).toBeGreaterThanOrEqual(Math.floor(more));
    expect(room.room - before).toBeLessThanOrEqual(Math.ceil(more));
  });
});
