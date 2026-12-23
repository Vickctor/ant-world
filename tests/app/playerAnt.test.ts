import { GameContainer } from '@app/GameContainer';
import type { SaveSource } from '@application/SaveService';
import { FOREST } from '@content/blueprints/forest';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { CARRY_STRIDE, carryCode } from '@domain/labor/AntAgents';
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
function garden(workers?: number) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    {
      seed: 42,
      phase: 'established',
      debug: false,
      difficulty: 'normal',
      ...(workers && { workers }),
    },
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

describe("the player's ant at work (M9-04)", () => {
  const still = { type: 'SteerAnt', yaw: 0, ahead: 0, side: 0, run: false } as const;

  it('bites off food at her feet and puts it in the store; the colony hears of it', () => {
    const { game, agents, moves, slot, id, put, run } = garden();
    const { labor } = game.work;
    game.port.send({ type: 'DebugDropFood', kind: 'seeds' });
    run(0.2);
    const item = (game.port as unknown as SaveSource).save(0).world.food?.items.at(-1);
    if (!item) throw new Error('No food');
    put(item.x + 5, item.z);
    game.port.send({ type: 'TakeAnt', antId: id });
    run(0.4);
    const info = () => game.port.query({ type: 'Player' });
    expect(['bite', 'drink']).toContain(info()?.offer);
    expect(game.port.query({ type: 'Smells' }).some(({ kind }) => kind === 'food')).toBe(true);
    game.port.send({ type: 'AntAct' });
    run(1);
    expect(info()?.doing).toBe(info()?.offer);
    // Walking off, she leaves it.
    game.port.send({ ...still, side: 1 });
    run(0.3);
    game.port.send(still);
    run(0.3);
    expect(info()?.doing).toBe('none');
    game.port.send({ type: 'AntAct' });
    run(7);
    const carried = agents.carriedMg(slot);
    expect(carried).toBeGreaterThan(0);
    expect(info()?.offer).toBe('none');

    const store = game.world.zones.find(({ purpose }) => purpose === 'store');
    if (!store) throw new Error('No store');
    const { voxelMm } = NEST_SLICE;
    const [x, y] = [store.x * voxelMm, (store.y - store.radiusY) * voxelMm];
    const cell = game.work.walk.cellBy(REGION_NEST, Float32Array.of(x, y, 6, 0, 1, 0));
    game.port.send({ type: 'ReleaseAnt' });
    run(0.1);
    moves.place(slot, REGION_NEST, cell, 0);
    game.port.send({ type: 'TakeAnt', antId: id });
    run(0.4);
    expect(info()?.offer).toBe('store');
    expect(info()?.store).not.toBeNull();
    const before = game.work.tally.sugarMg + game.work.tally.proteinMg;
    game.port.send({ type: 'AntAct' });
    run(2.5);
    expect(agents.carriedMg(slot)).toBe(0);
    expect(game.work.tally.sugarMg + game.work.tally.proteinMg).toBeGreaterThan(before);
    expect(labor.jobs.jobs.length).toBeGreaterThan(0);
  });

  it("counts her bite as her squad's", () => {
    const { game, agents, id, slot, moves, put, run } = garden(40);
    game.port.send({ type: 'DebugDropFood', kind: 'seeds' });
    run(0.2);
    const item = (game.port as unknown as SaveSource).save(0).world.food?.items.at(-1);
    if (!item) throw new Error('No food');
    const took: number[] = [];
    game.port.on('SquadTook', ({ slot: squad }) => took.push(squad));
    game.port.send({ type: 'FormSquad', x: 200, z: 200, foodId: null, count: 6 });
    run(0.2);
    const hers = game.port.query({ type: 'Squads' })?.squads[0]?.members[0] ?? id;
    const i = agents.indexOf(hers);
    put(item.x + 5, item.z);
    moves.place(i, REGION_SURFACE, moves.cell[slot] ?? 0, 0);
    game.port.send({ type: 'TakeAnt', antId: hers });
    run(0.4);
    game.port.send({ type: 'AntAct' });
    run(8);
    expect(agents.carriedMg(i)).toBeGreaterThan(0);
    expect(took).toEqual([1]);
    expect(game.port.query({ type: 'Squads' })?.squads[0]?.loads).toBe(1);
  });

  it('drums the aphids until her crop is full', () => {
    const { game, agents, moves, slot, id, run } = garden();
    const herd = (game.port as unknown as SaveSource).save(0).world.aphids?.[0];
    const nav = game.work.plants[herd?.plant ?? 0];
    if (!herd || !nav) throw new Error('No aphids');
    // The honeydew comes by the garden's minutes.
    run(65);
    moves.place(slot, REGION_PLANT + herd.plant, nav.aphidCells[0] ?? 0, 0);
    game.port.send({ type: 'TakeAnt', antId: id });
    run(0.4);
    expect(game.port.query({ type: 'Player' })?.offer).toBe('milk');
    game.port.send({ type: 'AntAct' });
    run(5);
    expect(agents.carriedMg(slot)).toBeGreaterThan(0);
    expect(game.port.query({ type: 'Player' })?.load).toBe('honeydew');
  });

  it('walks out of the middle forest into the big one and back', () => {
    const { game, moves, player, slot, id, put, run, at, yawTo } = garden();
    const z = 80;
    put(985, z);
    game.port.send({ type: 'TakeAnt', antId: id });
    run(0.2);
    const heights: number[] = [];
    const steer = (x: number) =>
      game.port.send({ type: 'SteerAnt', yaw: yawTo(x, z), ahead: 1, side: 0, run: true });
    for (let k = 0; k < 60 && at()[0] < 1_040; k++) {
      steer(1_200);
      run(0.1);
      heights.push(at()[1]);
    }
    expect(at()[0]).toBeGreaterThan(1_010);
    expect(moves.region[slot]).toBe(game.work.far?.region);
    // No step in the ground where the two forests meet.
    for (let k = 1; k < heights.length; k++) {
      expect(Math.abs((heights[k] ?? 0) - (heights[k - 1] ?? 0))).toBeLessThan(3);
    }
    for (let k = 0; k < 60 && at()[0] > 980; k++) {
      steer(800);
      run(0.1);
    }
    expect(moves.region[slot]).toBe(REGION_SURFACE);
    expect(player.id).toBe(id);
  });
});

describe("the player's own trail (M9-05)", () => {
  /** With a seed in her jaws at (x, z), the player in her. */
  function loadedAt(x: number, z: number) {
    const g = garden();
    const { game, agents, slot, id, put, run } = g;
    put(x, z);
    agents.carryKind[slot] = carryCode('seeds');
    agents.carry[slot * CARRY_STRIDE] = 0.2;
    game.port.send({ type: 'TakeAnt', antId: id });
    run(0.3);
    const info = () => game.port.query({ type: 'Player' });
    const trails = () => game.port.query({ type: 'Trails' })?.trails ?? [];
    return { ...g, info, trails };
  }

  function walkHome({ game, moves, slot, run, yawTo }: ReturnType<typeof loadedAt>): void {
    const { entrance } = game.world.ground.blueprint;
    for (let k = 0; k < 400 && moves.region[slot] === REGION_SURFACE; k++) {
      const yaw = yawTo(entrance.x, entrance.z);
      game.port.send({ type: 'SteerAnt', yaw, ahead: 1, side: 0, run: false });
      run(0.1);
    }
    run(0.2);
  }

  it('becomes a trail of the colony when she is home, and the others hear of it', () => {
    const g = loadedAt(120, 40);
    const { game, info, trails, run, moves, slot } = g;
    const laid: number[] = [];
    game.port.on('TrailLaid', ({ slot: at }) => laid.push(at));
    expect(info()?.trail).toBe('ready');
    game.port.send({ type: 'AntTrail' });
    run(0.2);
    expect(info()?.trail).toBe('laying');
    walkHome(g);
    expect(moves.region[slot]).toBe(REGION_NEST);
    expect(laid).toEqual([1]);
    const [trail] = trails();
    const { entrance } = game.world.ground.blueprint;
    expect(trail?.points.slice(0, 2)).toEqual([entrance.x, entrance.z]);
    const [x = 0, z = 0] = trail?.points.slice(-2) ?? [];
    expect(Math.hypot(x - 120, z - 40)).toBeLessThan(25);
    expect(trail?.strength).toBeGreaterThan(0.3);
    expect(info()?.dripped).toEqual([]);
  });

  it('gives it up on the key, and lays none without food or a free place', () => {
    const { game, agents, slot, info, trails, run } = loadedAt(120, 40);
    game.port.send({ type: 'AntTrail' });
    run(0.2);
    game.port.send({ type: 'AntTrail' });
    run(0.1);
    expect(info()?.trail).toBe('none');
    run(0.1);
    for (const z of [80, 120, 160]) game.port.send({ type: 'DrawTrail', points: [90, z] });
    run(0.3);
    expect(trails()).toHaveLength(3);
    expect(info()?.trail).toBe('full');
    game.port.send({ type: 'AntTrail' });
    run(0.2);
    expect(info()?.trail).toBe('full');
    agents.dropLoad(slot);
    run(0.2);
    expect(info()?.trail).toBe('none');
  });

  it('is walked by the others, whose loads keep it strong', () => {
    const g = garden();
    const { game, slot, id, put, run, moves, yawTo } = g;
    const { entrance } = game.world.ground.blueprint;
    game.port.send({ type: 'DebugDropFood', kind: 'strawberry' });
    run(0.2);
    const item = (game.port as unknown as SaveSource).save(0).world.food?.items.at(-1);
    if (!item) throw new Error('No food');
    put(item.x + 5, item.z);
    game.port.send({ type: 'TakeAnt', antId: id });
    run(0.4);
    game.port.send({ type: 'AntAct' });
    run(8);
    game.port.send({ type: 'AntTrail' });
    for (let k = 0; k < 400 && moves.region[slot] === REGION_SURFACE; k++) {
      // Now and then round what stands in her way.
      const yaw = yawTo(entrance.x, entrance.z) + (k % 30 > 22 ? 0.9 : 0);
      game.port.send({ type: 'SteerAnt', yaw, ahead: 1, side: 0, run: false });
      run(0.1);
    }
    run(0.3);
    const strength = () => game.port.query({ type: 'Trails' })?.trails[0]?.strength ?? 0;
    const laid = strength();
    expect(laid).toBeGreaterThan(0.3);
    game.port.send({ type: 'ReleaseAnt' });
    run(180);
    // By itself it would only fade.
    expect(strength()).toBeGreaterThan(laid);
  }, 30_000);
});

describe("the player's ant in a fight (M9-06)", () => {
  /** She stands beside an insect that has just come, the player in her. */
  function facing(kind: 'beetle' | 'caterpillar', helpers = 0) {
    const g = garden(helpers > 0 ? 200 : undefined);
    const { game, agents, moves, slot, id, put, run, yawTo } = g;
    game.port.send({ type: 'DebugCallPrey', kind });
    // Unseen insects the port does not tell of (MS-04).
    game.port.send({ type: 'DebugSeeGarden' });
    run(0.2);
    const saved = () => (game.port as unknown as SaveSource).save(0).world.prey?.items ?? [];
    const preyId = saved().at(-1)?.id ?? -1;
    const prey = () => game.port.query({ type: 'Prey', id: preyId });
    const { x = 0, z = 0 } = prey() ?? {};
    if (helpers > 0) {
      game.port.send({ type: 'FormSquad', count: helpers, x, z: z + 60, foodId: null });
      run(0.2);
      const squad = game.port.query({ type: 'Squads' })?.squads[0];
      const near = game.work.surface.nearestWalkable(x, z + 40, 5);
      for (const ant of squad?.members ?? []) {
        const i = agents.indexOf(ant);
        if (i !== slot) moves.place(i, REGION_SURFACE, near, 0);
      }
    }
    put(x + 5, z);
    game.port.send({ type: 'TakeAnt', antId: id });
    run(0.3);
    const yaw = yawTo(prey()?.x ?? 0, prey()?.z ?? 0);
    game.port.send({ type: 'SteerAnt', yaw, ahead: 0, side: 0, run: false });
    run(0.2);
    const info = () => game.port.query({ type: 'Player' });
    return { ...g, preyId, prey, info };
  }

  it('seizes an insect, holds it still and wears it down; the key lets go', () => {
    const { game, prey, info, run } = facing('caterpillar');
    expect(info()?.foe).toMatchObject({ kind: 'caterpillar', ants: 1, held: false });
    expect(info()?.offer).toBe('none');
    game.port.send({ type: 'AntAct' });
    run(1);
    expect(info()?.foe?.held).toBe(true);
    expect(prey()?.doing).toBe('struggling');
    expect(info()?.foe?.vigour).toBeLessThan(1);
    game.port.send({ type: 'AntAct' });
    run(0.3);
    expect(info()?.foe?.held ?? false).toBe(false);
    expect(prey()?.doing).not.toBe('struggling');
  });

  it('brings it down with the squad that waits near by', () => {
    const { game, preyId, prey, info, run } = facing('caterpillar', 14);
    const fought: unknown[] = [];
    game.port.on('InsectFought', (event) => fought.push(event));
    expect(info()?.foe?.ants).toBeGreaterThan(10);
    game.port.send({ type: 'AntAct' });
    run(1);
    expect(game.port.query({ type: 'Squads' })?.squads[0]?.preyId).toBe(preyId);
    for (let k = 0; k < 120 && prey() && info()?.antId !== null; k++) run(1);
    expect(prey()).toBeNull();
    if (info()?.antId !== null) expect(info()?.fought).toBe('killed');
    expect(fought).toMatchObject([{ prey: 'caterpillar', outcome: 'killed' }]);
  }, 30_000);

  it('is told of when she fights alone, without any squad', () => {
    const { game, agents, prey, slot, run } = facing('caterpillar');
    const fought: string[] = [];
    game.port.on('InsectFought', ({ outcome }) => fought.push(outcome));
    game.port.on('HuntEnded', () => fought.push('squad'));
    const ant = agents.ants[slot];
    if (!ant) throw new Error('No ant');
    // As strong as a whole squad, so that it is soon over.
    Object.defineProperty(ant, 'strength', { value: 20 });
    game.port.send({ type: 'AntAct' });
    for (let k = 0; k < 60 && prey(); k++) run(1);
    expect(fought).toEqual(['killed']);
  });

  it('leaves the fight when the player leaves her', () => {
    const { game, agents, preyId, prey, slot, run } = facing('caterpillar');
    game.port.send({ type: 'AntAct' });
    run(0.5);
    game.port.send({ type: 'ReleaseAnt' });
    run(0.5);
    expect(prey()?.doing).not.toBe('struggling');
    expect(agents.item[slot]).not.toBe(preyId);
  });
});
