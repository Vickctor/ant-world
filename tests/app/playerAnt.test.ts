import { GameContainer } from '@app/GameContainer';
import { FOREST } from '@content/blueprints/forest';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { SoilSurface } from '@domain/player/SoilSurface';
import { REGION_NEST, REGION_PLANT, REGION_SURFACE } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';

const FRAME_MS = 20;

/** A cell in the first tunnel. */
function nestCell({ work }: GameContainer): number {
  const { voxelMm } = NEST_SLICE;
  const frame = Float32Array.of(64.5 * voxelMm, 85.5 * voxelMm, 4.5 * voxelMm, 0, 0, 0);
  return work.walk.cellBy(REGION_NEST, frame);
}

/** A running game with one worker out in the garden, and hands on it. */
function garden() {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 42, phase: 'established', debug: false, difficulty: 'normal' },
    { frames, wallClock: clock, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frames(10, FRAME_MS);
  const { labor, surface } = game.work;
  const { agents, moves, player } = labor;
  const slot = agents.castes.findIndex((_, i) => i < agents.count && agents.caste(i) === 'worker');
  const put = (x: number, z: number) =>
    moves.place(slot, REGION_SURFACE, surface.nearestWalkable(x, z, 4), 0);
  const id = agents.ids[slot] ?? -1;
  const run = (seconds: number) =>
    frames.frames(Math.round((seconds * 1_000) / FRAME_MS), FRAME_MS);
  const at = () => {
    const pos = new Float32Array(3);
    moves.position(slot, pos, 0);
    return [...pos] as [number, number, number];
  };
  /** Turns her towards (x, z) on the ground. */
  const yawTo = (x: number, z: number) => {
    const [px, , pz] = at();
    const [, , , , , , nx = 0, , nz = 0] = player.now;
    const dx = x - px;
    const dz = z - pz;
    return Math.atan2(nz * dx - nx * dz, nx * dx + nz * dz);
  };
  return { game, agents, moves, player, slot, id, put, run, at, yawTo };
}

describe("the player's ant (M9-02)", () => {
  it('walks where she is steered, faster running, and is nobody else’s then', () => {
    const { game, agents, player, slot, id, put, run, at, yawTo } = garden();
    put(0, 60);
    game.port.send({ type: 'TakeAnt', antId: id });
    run(0.2);
    expect(player.held).toBe(true);
    const from = at();
    run(2);
    expect(at()).toEqual(from);
    const steer = { type: 'SteerAnt', ahead: 1, side: 0 } as const;
    const yaw = yawTo(0, 160);
    game.port.send({ ...steer, yaw, run: false });
    run(1);
    const walked = at()[2] - from[2];
    expect(walked).toBeGreaterThan(5);
    game.port.send({ ...steer, yaw, run: true });
    const middle = at()[2];
    run(1);
    expect(at()[2] - middle).toBeGreaterThan(walked * 1.7);
    expect(agents.job[slot]).toBe(-1);
    game.port.send({ type: 'ReleaseAnt' });
    run(3);
    expect(player.id).toBeNull();
    expect(player.ended).toBe('left');
    expect(agents.state[slot]).not.toBe(0);
  });

  it('climbs the dandelion and comes down again, then goes on with the work', () => {
    const { game, moves, player, slot, id, put, run, at, yawTo } = garden();
    const [plant] = FOREST.plants;
    put(plant.x - 70, plant.z + 20);
    game.port.send({ type: 'TakeAnt', antId: id });
    run(0.2);
    let top = 0;
    const steer = (ahead: 1 | -1, yaw: number) =>
      game.port.send({ type: 'SteerAnt', yaw, ahead, side: 0, run: true });
    for (let k = 0; k < 30 && moves.region[slot] === REGION_SURFACE; k++) {
      steer(1, yawTo(plant.x, plant.z));
      run(0.2);
    }
    expect(moves.region[slot]).toBe(REGION_PLANT);
    for (let k = 0; k < 40; k++) {
      run(0.1);
      top = Math.max(top, at()[1]);
    }
    expect(top).toBeGreaterThan(90);
    steer(-1, player.yaw);
    run(12);
    expect(moves.region[slot]).toBe(REGION_SURFACE);
    expect(Math.hypot(at()[0] - plant.x, at()[2] - plant.z)).toBeGreaterThan(2);
    game.port.send({ type: 'ReleaseAnt' });
    run(20);
    // Her own mind has her on her way, or home.
    expect(moves.hasTarget(slot) || moves.region[slot] === REGION_NEST).toBe(true);
  });
});

describe("the player's ant in the nest (M9-03)", () => {
  /** Walks her by the keys towards the nest point (x, y), always turned along her surface. */
  function walkTo(g: ReturnType<typeof garden>, x: number, y: number, seconds: number) {
    const { game, player, run } = g;
    for (let k = 0; k < seconds * 10; k++) {
      const [px = 0, py = 0, , ux = 0, uy = 0, uz = 0, nx = 0, ny = 0, nz = 0] = player.now;
      const [dx, dy] = [x - px, y - py];
      if (Math.hypot(dx, dy) < 6) return true;
      // Left of north is up × north.
      const lx = uy * nz - uz * ny;
      const ly = uz * nx - ux * nz;
      const yaw = Math.atan2(lx * dx + ly * dy, nx * dx + ny * dy);
      game.port.send({ type: 'SteerAnt', yaw, ahead: 1, side: 0, run: true });
      run(0.1);
    }
    return false;
  }

  it('goes in at the entrance, down the shaft, and comes out again', () => {
    const g = garden();
    const { game, moves, player, slot, id, put, run, yawTo } = g;
    const { entrance } = game.world.ground.blueprint;
    put(entrance.x + 14, entrance.z + 6);
    game.port.send({ type: 'TakeAnt', antId: id });
    run(0.2);
    for (let k = 0; k < 30 && moves.region[slot] === REGION_SURFACE; k++) {
      const yaw = yawTo(entrance.x, entrance.z);
      game.port.send({ type: 'SteerAnt', yaw, ahead: 1, side: 0, run: true });
      run(0.1);
    }
    expect(moves.region[slot]).toBe(REGION_NEST);
    expect([...player.before]).not.toContain(entrance.x);
    // The first bend of the shaft, 12 voxels down.
    expect(walkTo(g, 145, 176, 8)).toBe(true);
    expect(walkTo(g, 151, 204, 8)).toBe(false);
    expect(moves.region[slot]).toBe(REGION_SURFACE);
  });

  it('never leaves the walls, floor and ceiling, whichever way she goes', () => {
    const g = garden();
    const { game, player, id, run, moves, slot } = g;
    game.port.send({ type: 'TakeAnt', antId: id });
    moves.place(slot, REGION_NEST, nestCell(game), 0);
    run(0.2);
    const soil = new SoilSurface(game.world.nest);
    const seen = new Set<string>();
    for (let k = 0; k < 400; k++) {
      // Straight on for a while, then another way: round the tunnel, and along it.
      const yaw = Math.PI / 2 + Math.floor(k / 40) * 0.8;
      game.port.send({ type: 'SteerAnt', yaw, ahead: 1, side: 0, run: true });
      run(0.1);
      if (moves.region[slot] !== REGION_NEST) break;
      const [x = 0, y = 0, z = 0, ux = 0, uy = 0, uz = 0] = player.now;
      expect(Math.abs(soil.density(x, y, z) - 0.5)).toBeLessThan(0.05);
      expect(Math.hypot(ux, uy, uz)).toBeCloseTo(1, 4);
      seen.add(uy > 0.7 ? 'floor' : uy < -0.7 ? 'ceiling' : 'wall');
    }
    expect([...seen].sort()).toEqual(['ceiling', 'floor', 'wall']);
  });
});
