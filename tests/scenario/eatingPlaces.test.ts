import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { FOOD_BALANCE } from '@content/balance/food';
import { LABOR_BALANCE } from '@content/balance/labor';
import { FOOD_MODELS } from '@content/foodModels';
import {
  STATE_MOVING,
  STATE_WORKING,
  STEP_TAKE,
  STEP_TO_FOOD,
  TASK_HAUL,
} from '@domain/labor/AntAgents';
import { ANT_CLIP_BITE, ANT_CLIP_DRINK, SNAPSHOT_VISUAL_BYTES } from '@domain/sim/RenderSnapshot';
import type { SaveGame } from '@domain/sim/SaveGame';
import { FoodItem, type FoodItemData, type FoodKind } from '@domain/world/FoodItem';
import { rimAt, widestRim } from '@domain/world/foodRim';
import { REGION_SURFACE } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt } from '../support/resumeGame';

/**
 * Where the ants stop to eat (M8-19): with the mouth at the drawn edge of every kind of food,
 * turned to it, round it and apart from each other; of a whole piece and of what is left of one.
 */
const KINDS = Object.keys(FOOD_MODELS) as FoodKind[];
const EATERS = 5;
const FIRST_ID = 900_000;
const { mouthMm, sipMm, biteMm, apartMm } = LABOR_BALANCE.eating;

type Load = 'sugarMg' | 'proteinMg' | 'waterMg' | 'materialMg';
type Game = ReturnType<typeof resumeAt>;

/** A game with one piece of every kind, each `left` full, at open places of the garden. */
function garden(left: number, far = false): Game {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 7, phase: 'established', debug: true, workers: 60, difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  frames.frames(2);
  const save = (game.port as LocalSimulationPort).save();
  const spots = far ? farSpots(game) : openSpots(game, KINDS.length);
  const now = save.time.worldMs;
  const items = KINDS.map((kind, k): FoodItemData => {
    const nature: Partial<Record<Load, number>> = FOOD_BALANCE.kinds[kind];
    const { sugarMg = 0, proteinMg = 0, waterMg = 0, materialMg = 0 } = nature;
    const whole = sugarMg + proteinMg + waterMg + materialMg;
    return {
      ...{ id: FIRST_ID + k, kind, scale: 1, ...(spots[k] ?? { x: 0, z: 0 }), yaw: 0.4 + k },
      ...{ appearedAt: now, freshUntil: now + 1e9, goneAt: now + 2e9, spoiled: false },
      ...{ sugarMg: sugarMg * left, proteinMg: proteinMg * left, waterMg: waterMg * left },
      ...{ materialMg: materialMg * left, takenMg: whole * (1 - left) },
    } as FoodItemData;
  });
  const { world } = save;
  const patched = { ...save, world: { ...world, food: { ...world.food, items } } };
  return resumeAt(patched as unknown as SaveGame, clock);
}

/** `count` places with nothing in the way within reach of the biggest food. */
function openSpots(game: GameContainer, count: number): { x: number; z: number }[] {
  const { surface } = game.work;
  const spots: { x: number; z: number }[] = [];
  for (let k = 0; spots.length < count && k < 4_000; k++) {
    const [x, z] = [Math.cos(k * 2.4) * (60 + k / 8), Math.sin(k * 2.4) * (60 + k / 8)];
    if (spots.some((o) => Math.hypot(o.x - x, o.z - z) < 60)) continue;
    let open = true;
    for (let a = 0; a < 48 && open; a++) {
      const r = 4 + (a % 4) * 6;
      open = surface.nearestWalkable(x + Math.cos(a) * r, z + Math.sin(a) * r, 0) >= 0;
    }
    if (open) spots.push({ x, z });
  }
  expect(spots).toHaveLength(count);
  return spots;
}

/** Places in the 20 m forest beyond the garden's fine grid, in regions apart. */
function farSpots(game: GameContainer): { x: number; z: number }[] {
  const cells = game.work.far?.cells;
  const spots: { x: number; z: number }[] = [];
  for (let k = 0; spots.length < KINDS.length && k < 400; k++) {
    const [x, z] = [1_270 + (k % 20) * 100, -1_430 + Math.floor(k / 20) * 100];
    if ((cells?.nearestWalkable(x, z, 0) ?? -1) >= 0) spots.push({ x, z });
  }
  return spots;
}

/** Sends `EATERS` ants from one side to food `id`; the slots of those who stand eating it. */
function serve({ game, frames }: Game, item: FoodItem): number[] {
  const { agents, moves, route, jobs } = game.work.labor;
  const { surface, far } = game.work;
  const out = far && Math.abs(item.x) > far.innerHalfMm ? far : null;
  const [region, cells] = out ? [out.region, out.cells] : [REGION_SURFACE, surface];
  const job = jobs.post('haul', item.id, EATERS);
  const sent: number[] = [];
  for (let i = agents.count - 1; i > 0 && sent.length < EATERS; i--) {
    if (agents.caste(i) !== 'worker' || agents.carriedMg(i) > 0) continue;
    const from = widestRim(item) + 8 + sent.length;
    moves.place(i, region, cells.nearestWalkable(item.x - from, item.z, 4), 0);
    agents.task[i] = TASK_HAUL;
    agents.item[i] = item.id;
    agents.job[i] = job.id;
    agents.step[i] = STEP_TO_FOOD;
    agents.state[i] = STATE_MOVING;
    jobs.claim(job);
    const cell = cells.nearestWalkable(item.x, item.z, 5);
    route.setGoalNear(i, region, cell, item.x, item.z, widestRim(item) + 5, i);
    sent.push(i);
  }
  const eating = () =>
    sent.filter((i) => agents.step[i] === STEP_TAKE && agents.state[i] === STATE_WORKING);
  for (let t = 0; t < (out ? 120 : 60) && eating().length < EATERS; t++) frames.frames(10);
  // A moment to turn to it.
  frames.frames(40);
  return eating();
}

/** Checks one ant at `item`: its distance, its way and its movement. */
function checkEater(game: GameContainer, item: FoodItem, i: number, liquid: boolean): number {
  const at = new Float32Array(9);
  game.work.labor.moves.readStand(i, at);
  const [x, z] = [(at[0] ?? 0) - item.x, (at[2] ?? 0) - item.z];
  const angle = Math.atan2(z, x);
  const mouth = Math.hypot(x, z) - mouthMm;
  const name = `${item.kind} ${item.leftShare.toFixed(1)}`;
  // The mouth is just inside the edge of what is drawn there.
  expect(mouth - rimAt(item, angle), name).toBeCloseTo(-(liquid ? sipMm : biteMm), 1);
  const turned = Math.atan2(at[8] ?? 0, at[6] ?? 0) - (angle + Math.PI);
  expect(Math.cos(turned), name).toBeGreaterThan(0.9);
  const clip = game.snapshots.current.antVisual[i * SNAPSHOT_VISUAL_BYTES + 2];
  expect(clip, name).toBe(liquid ? ANT_CLIP_DRINK : ANT_CLIP_BITE);
  return angle;
}

describe('eating outside', () => {
  it.each([1, 0.3])('is done at the edge of every kind of food, %s of it left', (left) => {
    const play = garden(left);
    const { game } = play;
    const { food } = (game.port as LocalSimulationPort).save().world;
    for (const kind of KINDS) {
      const data = food?.items.find((one) => one.id === FIRST_ID + KINDS.indexOf(kind));
      if (!data) throw new Error(`No ${kind}`);
      const item = new FoodItem(data);
      const eaters = serve(play, item);
      expect(eaters.length, kind).toBeGreaterThanOrEqual(EATERS - 1);
      const liquid = FOOD_BALANCE.kinds[kind].carry === 'crop';
      const angles = eaters.map((i) => checkEater(game, item, i, liquid)).sort((a, b) => a - b);
      // They all came from one side, and went round it: no side of more than 200° is empty.
      const gaps = angles.map((a, k) => (angles[k + 1] ?? (angles[0] ?? 0) + 2 * Math.PI) - a);
      expect(Math.max(...gaps), kind).toBeLessThan((200 / 180) * Math.PI);
      expect(nearest(game, eaters), kind).toBeGreaterThan(apartMm * 0.5);
    }
  });
});

it('is done at the edge in the far forest too, on its fine and its coarse grid', () => {
  const play = garden(1, true);
  const { game } = play;
  const { food } = (game.port as LocalSimulationPort).save().world;
  for (const kind of ['insect', 'puddle', 'acorn', 'preyBeetle'] as const) {
    const data = food?.items.find((one) => one.id === FIRST_ID + KINDS.indexOf(kind));
    if (!data) throw new Error(`No ${kind}`);
    const item = new FoodItem(data);
    const eaters = serve(play, item);
    expect(eaters.length, kind).toBeGreaterThan(0);
    const liquid = FOOD_BALANCE.kinds[kind].carry === 'crop';
    for (const i of eaters) checkEater(game, item, i, liquid);
  }
});

/** The least distance between two of the ants (mm). */
function nearest(game: GameContainer, ants: readonly number[]): number {
  const p = new Float32Array(6);
  let least = Number.POSITIVE_INFINITY;
  for (const a of ants) {
    for (const b of ants) {
      if (a === b) continue;
      game.work.labor.moves.position(a, p, 0);
      game.work.labor.moves.position(b, p, 3);
      least = Math.min(least, Math.hypot((p[0] ?? 0) - (p[3] ?? 0), (p[2] ?? 0) - (p[5] ?? 0)));
    }
  }
  return least;
}
