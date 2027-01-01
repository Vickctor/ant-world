import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import type { SaveRepository } from '@application/ports/SaveRepository';
import type { MissionId } from '@domain/missions/Mission';
import type { SaveGame } from '@domain/sim/SaveGame';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/** The short missions, end to end (MS-22a, ADR-0068): the whole game, headless. */
const FPS = 60;
const SLOW_MS = 240_000;

function boot(seed: number) {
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
    { seed, phase: 'established', debug: true, workers: 100 },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR, saves: repository },
  );
  game.start();
  frames.frame(0);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  frames.frames(2 * FPS);
  return { game, frames, clock, saves };
}
type Game = ReturnType<typeof boot>;

const saveOf = (game: GameContainer) => (game.port as LocalSimulationPort).save();
const missionsOf = (game: GameContainer) => {
  const info = game.port.query({ type: 'Missions' });
  if (!info) throw new Error('the colony has missions');
  return info;
};

/** A game whose place `slot` starts with mission `id`. */
function bootWith(slot: number, id: MissionId): Game {
  for (let seed = 1; seed < 60; seed++) {
    const run = boot(seed);
    if (missionsOf(run.game).places[slot]?.open?.id === id) return run;
  }
  throw new Error(`no seed deals ${id}`);
}

function until({ frames }: Game, done: () => boolean, seconds: number): boolean {
  for (let k = 0; k < seconds * 4; k++) {
    if (done()) return true;
    frames.frames(FPS / 4);
  }
  return done();
}

describe('the short missions', () => {
  it(
    'a killed caterpillar does its mission: food lies near the nest, and a new one comes',
    () => {
      const run = bootWith(0, 'killCaterpillar');
      const { game, frames } = run;
      game.port.send({ type: 'DebugCallPrey', kind: 'caterpillar' });
      frames.frames(2);
      const prey = saveOf(game).world.prey?.items.find(({ kind }) => kind === 'caterpillar');
      const seeds = () => game.port.query({ type: 'Food' })?.items.map(({ id }) => id) ?? [];
      const before = new Set(seeds());
      const order = { x: 0, z: 0, foodId: null, preyId: prey?.id ?? -1, count: 20 };
      game.port.send({ type: 'FormSquad', ...order });
      expect(until(run, () => missionsOf(game).done === 1, 600)).toBe(true);
      // Its reward is food; the kill and the new stamps earn points of their own (M5-04).
      // The great missions (M10-07) add to the dot; of the short ones it is this one.
      expect(missionsOf(game).freshRecent).toBe(1);
      expect(missionsOf(game).points).toBeGreaterThanOrEqual(1);
      const given = game.port
        .query({ type: 'Food' })
        ?.items.find(({ id, kind }) => kind === 'seeds' && !before.has(id));
      expect(given).toBeDefined();
      expect(missionsOf(game).places[0]).toMatchObject({ open: null });
      expect(missionsOf(game).places[0]?.waitMin).toBeGreaterThan(28);
      // The half garden hour passes while the player is away, too.
      game.debug?.away.controller.jump(31);
      for (let k = 0; k < 200; k++) frames.frame();
      const next = missionsOf(game).places[0]?.open?.id;
      expect(next).toBeDefined();
      expect(next).not.toBe('killCaterpillar');
    },
    SLOW_MS,
  );

  it(
    'a squad left on guard does its time while the player is away, and earns a point',
    () => {
      const run = bootWith(1, 'longGuard');
      const { game, frames } = run;
      game.port.send({ type: 'FormSquad', x: 60, z: 60, foodId: null, count: 3 });
      // Long enough for the second's look to see it on guard.
      frames.frames(3 * FPS);
      game.debug?.away.controller.jump(22);
      expect(until(run, () => missionsOf(game).done === 1, 60)).toBe(true);
      expect(missionsOf(game).recent.map(({ id }) => id)).toContain('longGuard');
      // Its point, and those of the stamps earned in the day away (M5-04).
      expect(missionsOf(game).points).toBeGreaterThanOrEqual(1);
    },
    SLOW_MS,
  );

  it(
    'two marked posts are two groups out, and a break does not lose the time (M8-27)',
    () => {
      const run = bootWith(1, 'twoSquads');
      const { game, frames } = run;
      const open = () => missionsOf(game).places[1]?.open;
      game.port.send({ type: 'AssignWorkers', kind: 'guard', count: 6 });
      game.port.send({ type: 'PlacePost', x: 60, z: 60 });
      frames.frames(3 * FPS);
      expect(open()).toMatchObject({ count: 0, running: false });
      game.port.send({ type: 'PlacePost', x: -60, z: 60 });
      frames.frames(3 * FPS);
      expect(open()).toMatchObject({ count: 0, running: true });
      game.debug?.away.controller.jump(4);
      expect(until(run, () => (open()?.count ?? 0) >= 4, 60)).toBe(true);
      const slot = saveOf(game).directives?.guard.posts.at(-1)?.slot ?? 0;
      game.port.send({ type: 'RemovePost', slot });
      frames.frames(3 * FPS);
      expect(open()).toMatchObject({ count: 4, running: false });
      game.port.send({ type: 'PlacePost', x: -60, z: 60 });
      frames.frames(3 * FPS);
      game.debug?.away.controller.jump(7);
      expect(until(run, () => missionsOf(game).done === 1, 60)).toBe(true);
      expect(missionsOf(game).recent.map(({ id }) => id)).toContain('twoSquads');
    },
    SLOW_MS,
  );

  it(
    'a marked post with guards does the guarding too',
    () => {
      const run = bootWith(1, 'longGuard');
      const { game, frames } = run;
      const progress = () => missionsOf(game).places[1]?.open?.count;
      game.port.send({ type: 'AssignWorkers', kind: 'guard', count: 4 });
      frames.frames(3 * FPS);
      // The entrance's own guards are nobody's choice of a place.
      game.debug?.away.controller.jump(3);
      expect(until(run, () => progress() !== undefined, 10)).toBe(true);
      expect(progress()).toBe(0);
      game.port.send({ type: 'PlacePost', x: 60, z: 60 });
      frames.frames(3 * FPS);
      game.debug?.away.controller.jump(22);
      const done = () => missionsOf(game).recent.some(({ id }) => id === 'longGuard');
      expect(until(run, done, 60)).toBe(true);
    },
    SLOW_MS,
  );

  it(
    'goes on from a save exactly as it would have',
    () => {
      const { game, frames, clock } = boot(4);
      game.port.send({ type: 'SwapMission', slot: 2 });
      frames.frames(2 * FPS);
      const save = saveOf(game);
      expect(save.progress?.missions.swappedAt).not.toBeNull();
      const resumed = resumeAt(save, clock);
      frames.frame(0);
      expect(stateHash(resumed.game)).toBe(stateHash(game));
    },
    SLOW_MS,
  );
});
