import { GameContainer } from '@app/GameContainer';
import { FOREST } from '@content/blueprints/forest';
import { REGION_NEST, REGION_PLANT, REGION_SURFACE } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';

const FRAME_MS = 20;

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
