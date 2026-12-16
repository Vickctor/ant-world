import { GameContainer } from '@app/GameContainer';
import type { SaveRepository } from '@application/ports/SaveRepository';
import { SOIL_MATERIALS } from '@content/soil/soilMaterials';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { TASK_RALLY, TASKS } from '@domain/labor/AntAgents';
import type { SaveGame } from '@domain/sim/SaveGame';
import { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import { REGION_NEST } from '@domain/world/Region';
import { SaveCodec } from '@infrastructure/persistence/SaveCodec';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/**
 * The player's squads, end to end (MS-05b, ADR-0064): the whole game, headless. Free ants go
 * where they are sent and stay together; nobody leaves another work for it.
 */
const FPS = 60;
const MINUTE = 60 * FPS;
const SLOW_MS = 120_000;
type Ended = Extract<DomainEvent, { type: 'SquadEnded' }>;

function boot(workers = 60) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const saves: SaveGame[] = [];
  const repository: SaveRepository = {
    load: () => Promise.resolve({ kind: 'empty' }),
    save: (game) => {
      saves.push(game);
      return Promise.resolve({ bytes: 1 });
    },
  };
  const game = new GameContainer(
    { seed: 7, phase: 'established', debug: true, workers, difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR, saves: repository },
  );
  game.start();
  frames.frame(0);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  frames.frames(2 * FPS);
  const ended: Ended[] = [];
  const rejected: string[] = [];
  game.port.on('SquadEnded', (event) => ended.push(event));
  game.port.on('CommandRejected', (event) => rejected.push(event.reason));
  return { game, frames, clock, saves, ended, rejected };
}

function drop(game: GameContainer, frames: ManualFrames) {
  const before = new Set(game.port.query({ type: 'Food' })?.items.map((item) => item.id));
  game.port.send({ type: 'DebugDropFood', kind: 'apple' });
  game.port.send({ type: 'DebugSeeGarden' });
  frames.frames(2);
  const item = game.port.query({ type: 'Food' })?.items.find((it) => !before.has(it.id));
  if (!item) throw new Error('the food was dropped');
  return item;
}

const squadsOf = (game: GameContainer) => game.port.query({ type: 'Squads' });
const squadOf = (game: GameContainer, slot = 1) =>
  squadsOf(game)?.squads.find((squad) => squad.slot === slot);

/** A place `dx`, `dz` from the entrance. */
function off(game: GameContainer, dx: number, dz: number) {
  const { x, z } = game.world.ground.blueprint.entrance;
  return { x: x + dx, z: z + dz, foodId: null };
}

function outside(game: GameContainer): number {
  const { agents, moves } = game.work.labor;
  let n = 0;
  for (let i = 0; i < agents.count; i++) if (moves.region[i] !== REGION_NEST) n++;
  return n;
}

/** How much of an apple is left a few minutes after it fell, with or without a squad for it. */
function left(count: number, minutes: number): number {
  const { game, frames } = boot();
  const { id, x, z } = drop(game, frames);
  if (count > 0) game.port.send({ type: 'FormSquad', x, z, foodId: id, count });
  frames.frames(minutes * MINUTE);
  return game.port.query({ type: 'Food' })?.items.find((item) => item.id === id)?.left ?? 0;
}

describe('the player’s squads', () => {
  it(
    'bring food home faster than the colony alone, and a bigger one faster still',
    () => {
      const alone = left(0, 8);
      const few = left(4, 8);
      const many = left(15, 8);
      expect(few).toBeLessThan(alone);
      expect(many).toBeLessThan(few);
    },
    SLOW_MS,
  );

  it(
    'take only free ants, who cannot be given other work meanwhile',
    () => {
      const { game, frames, rejected } = boot();
      const free = squadsOf(game)?.free ?? 0;
      const directives = () => game.port.query({ type: 'Directives' });
      const shares = directives()?.shares;
      const { agents } = game.work.labor;
      const { id, x, z } = drop(game, frames);
      game.port.send({ type: 'FormSquad', x, z, foodId: id, count: free - 2 });
      game.port.send({ type: 'FormSquad', ...off(game, -50, -50), count: 500 });
      frames.frames(30 * FPS);
      expect(rejected).toEqual([]);
      expect(squadsOf(game)?.squads.map(({ members }) => members.length)).toEqual([free - 2, 2]);
      expect(squadsOf(game)?.free).toBe(0);
      expect(agents.countTask(TASK_RALLY)).toBeGreaterThan(free * 0.8);
      expect(agents.countTask(TASK_RALLY)).toBeLessThanOrEqual(free);
      expect(directives()).toMatchObject({ shares, inSquads: free });
      expect(agents.countTask(TASKS.indexOf('nurse'))).toBeGreaterThan(0);

      game.port.send({ type: 'AssignWorkers', kind: 'forage', count: 60 });
      frames.frames(2);
      expect(directives()?.shares).toEqual(shares);
      game.port.send({ type: 'DisbandSquad', slot: 2 });
      game.port.send({ type: 'AssignWorkers', kind: 'forage', count: 60 });
      frames.frames(2);
      expect(directives()?.shares.forage).toBe((shares?.forage ?? 0) + 2);
    },
    SLOW_MS,
  );

  it(
    'stay together at a place for as long as the player wants, and go where they are sent',
    () => {
      const { game, frames, ended } = boot();
      const { agents } = game.work.labor;
      game.port.send({ type: 'FormSquad', ...off(game, -60, -60), count: 10 });
      frames.frames(3 * MINUTE);
      expect(squadOf(game)?.arrived).toBeGreaterThanOrEqual(8);
      const members = squadOf(game)?.members;
      // Far longer than the old rally's hour would have let them, they are still there.
      frames.frames(75 * MINUTE);
      expect(ended).toEqual([]);
      expect(squadOf(game)?.members).toEqual(members);
      expect(squadOf(game)?.arrived).toBeGreaterThanOrEqual(8);

      game.port.send({ type: 'SendSquad', slot: 1, ...off(game, 60, 60) });
      frames.frames(2);
      expect(squadOf(game)?.arrived).toBe(0);
      frames.frames(3 * MINUTE);
      expect(squadOf(game)?.arrived).toBeGreaterThanOrEqual(8);

      game.port.send({ type: 'DisbandSquad', slot: 1 });
      frames.frames(2 * MINUTE);
      expect(ended.map(({ reason }) => reason)).toEqual(['disbanded']);
      expect(agents.countTask(TASK_RALLY)).toBe(0);
    },
    SLOW_MS,
  );

  it(
    'guarding a place leave the food there; sent for it they bring it, then are free again',
    () => {
      const { game, frames, ended } = boot();
      const food = drop(game, frames);
      const { x, z } = food;
      game.port.send({ type: 'FormSquad', x, z, foodId: null, count: 12 });
      frames.frames(4 * MINUTE);
      expect(squadOf(game)).toMatchObject({ food: null, loads: 0 });
      game.port.send({ type: 'SendSquad', slot: 1, x, z, foodId: food.id });
      for (let m = 0; m < 90 && ended.length === 0; m++) frames.frames(MINUTE);
      expect(ended[0]?.reason).toBe('done');
      expect(ended[0]?.loads).toBeGreaterThan(5);
      expect(squadsOf(game)?.squads).toEqual([]);
    },
    SLOW_MS,
  );

  it(
    'go home from the rain together, and back when it stops',
    () => {
      const { game, frames, ended, rejected } = boot(20);
      game.port.send({ type: 'FormSquad', ...off(game, -50, -50), count: 2 });
      frames.frames(2 * MINUTE);
      expect(squadOf(game)).toMatchObject({ arrived: 2, rest: null });
      game.port.send({ type: 'DebugSetWeather', kind: 'rain' });
      frames.frames(4 * MINUTE);
      expect(outside(game)).toBe(0);
      expect(squadOf(game)?.rest).toBe('weather');
      // An order in the rain is kept for after it.
      game.port.send({ type: 'SendSquad', slot: 1, ...off(game, 50, 50) });
      frames.frames(MINUTE);
      expect(outside(game)).toBe(0);
      game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
      frames.frames(3 * MINUTE);
      expect(squadOf(game)).toMatchObject({ arrived: 2, rest: null });
      expect([ended, rejected]).toEqual([[], []]);
    },
    SLOW_MS,
  );

  it(
    'rest in the nest at night, unless they are sent out in it',
    () => {
      const { game, frames, ended } = boot(20);
      const at = (minute: number) => game.port.send({ type: 'DebugSetTimeOfDay', minute });
      game.port.send({ type: 'FormSquad', ...off(game, -50, -50), count: 2 });
      frames.frames(2 * MINUTE);
      at(0);
      frames.frames(4 * MINUTE);
      expect(squadOf(game)).toMatchObject({ arrived: 0, rest: 'night' });
      game.port.send({ type: 'SendSquad', slot: 1, ...off(game, 50, 50) });
      frames.frames(4 * MINUTE);
      expect(squadOf(game)).toMatchObject({ arrived: 2, rest: null });
      // The next night they rest again.
      at(12 * 60);
      frames.frames(MINUTE);
      at(0);
      frames.frames(4 * MINUTE);
      expect(squadOf(game)).toMatchObject({ arrived: 0, rest: 'night' });
      expect(ended).toEqual([]);
    },
    SLOW_MS,
  );

  it(
    'go on from a save exactly as they would have',
    async () => {
      const { game, frames, clock, saves } = boot();
      const { id, x, z } = drop(game, frames);
      game.port.send({ type: 'FormSquad', x, z, foodId: id, count: 8 });
      game.port.send({ type: 'FormSquad', ...off(game, 60, -40), count: 4 });
      frames.frames(90 * FPS);
      const codec = new SaveCodec('test', new SoilMaterialTable(SOIL_MATERIALS));
      await game.saves?.saveNow();
      const save = saves.at(-1);
      if (!save) throw new Error('the game was saved');
      expect(save.directives?.squads.map(({ ants }) => ants.length)).toEqual([8, 4]);
      const file = await codec.toFile(save, clock.wall as never);
      const other = resumeAt((await codec.fromFile(file)).game, clock);
      for (let s = 0; s < 120; s++) {
        frames.frames(FPS);
        other.frames.frames(FPS);
        expect(stateHash(other.game)).toBe(stateHash(game));
      }
    },
    SLOW_MS,
  );

  it(
    'are still together when the player comes back from an absence',
    () => {
      const { game, frames, ended } = boot(20);
      game.port.send({ type: 'FormSquad', ...off(game, -50, -50), count: 2 });
      frames.frames(MINUTE);
      const before = squadOf(game)?.members;
      game.debug?.away.controller.jump(30);
      frames.frames(2);
      expect(ended).toEqual([]);
      expect(squadOf(game)?.members).toEqual(before);
      frames.frames(3 * MINUTE);
      expect(squadOf(game)?.arrived).toBe(2);
    },
    SLOW_MS,
  );
});
