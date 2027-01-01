import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { ENTRANCE_BALANCE } from '@content/balance/entrance';
import { FRESH_SLICE, NEST_SLICE } from '@content/blueprints/nestSlice';
import { TASK_DIG } from '@domain/labor/AntAgents';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/**
 * A new game in fresh soil (M3-04, ADR-0077; the owner's choices of 2026-12-17): the shaft and
 * the queen's founding chamber, where the young and the food lie together; ten workers, two or
 * three of them digging; the first brood chamber begun by the colony itself, below the reach
 * of the rain. The ready dug nest stays for `nest: 'ready'`.
 */
const FPS = 60;
const SLOW_MS = 300_000;

function boot(nest: 'fresh' | 'ready' = 'fresh') {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 5, phase: 'established', debug: true, nest },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  frames.frames(FPS);
  return { game, frames, clock };
}

const digging = (game: GameContainer) => {
  const info = game.port.query({ type: 'Digging' });
  if (!info) throw new Error('digging expected');
  return info;
};

const chambers = (game: GameContainer) => game.port.query({ type: 'Chambers' })?.chambers ?? [];

function diggers(game: GameContainer): number {
  const { agents } = game.work.labor;
  let n = 0;
  for (let i = 0; i < agents.count; i++) if (agents.task[i] === TASK_DIG) n++;
  return n;
}

describe('a new game in fresh soil', () => {
  it(
    'starts in the founding chamber, and the colony begins its first brood chamber itself',
    () => {
      const { game, frames } = boot();
      const rooms = chambers(game);
      expect(rooms.map((room) => room.use)).toEqual(['founding']);
      const [founding] = rooms;
      // The queen, the young and the food lie together in it.
      expect(founding?.queen).toBe(true);
      expect(founding?.young?.room).toBeGreaterThan(22);
      expect(founding?.food?.sugar.roomMg).toBeGreaterThan(0);
      const workers = game.port.query({ type: 'Colony' })?.ants.filter((a) => a.caste === 'worker');
      expect(workers).toHaveLength(10);
      // The first brood chamber is marked, without the player.
      const [mark] = digging(game).marks;
      expect(mark?.purpose).toBe('brood');
      expect(digging(game).marks).toHaveLength(1);
      // Two or three dig it from the start.
      frames.frames(3 * 60 * FPS);
      expect(diggers(game)).toBeGreaterThanOrEqual(2);
      expect(diggers(game)).toBeLessThanOrEqual(3);
      frames.frames(7 * 60 * FPS);
      expect(digging(game).moundMm3).toBeGreaterThan(0);
    },
    SLOW_MS,
  );

  it(
    'digs the first brood chamber out within a day, below the rain’s reach',
    () => {
      const { game, frames } = boot();
      for (let h = 0; h < 3 && digging(game).marks.length > 0; h++) {
        game.debug?.away.controller.jump(8 * 60);
        frames.frame();
      }
      expect(digging(game).marks).toEqual([]);
      const rooms = chambers(game);
      expect(rooms.map((room) => room.use)).toEqual(['founding', 'brood']);
      const depth = FRESH_SLICE.depthVoxels - 1 - (rooms[1]?.y ?? 0);
      expect(depth).toBeGreaterThan(ENTRANCE_BALANCE.inflow.reachVoxels);
      expect(game.port.query({ type: 'Absence' })?.dug).toContain('brood');
    },
    SLOW_MS,
  );

  it(
    'goes on from its save the same, still in fresh soil',
    () => {
      const { game, clock } = boot();
      const save = (game.port as LocalSimulationPort).save(game.loop.pendingMs);
      expect(save.config.nest).toBe('fresh');
      const runs = [resumeAt(save, clock), resumeAt(save, clock)];
      for (const run of runs) run.frames.frames(2 * 60 * FPS);
      const [a, b] = runs;
      if (!a || !b) throw new Error('two runs expected');
      expect(chambers(a.game).map((room) => room.use)).toEqual(['founding']);
      expect(stateHash(a.game)).toBe(stateHash(b.game));
    },
    SLOW_MS,
  );

  it(
    'keeps the ready dug nest for the tests and the debug route',
    () => {
      const { game } = boot('ready');
      const withUse = NEST_SLICE.chambers.filter((chamber) => chamber.purpose !== null);
      expect(chambers(game).filter((room) => room.use !== 'hollow')).toHaveLength(withUse.length);
      expect(digging(game).marks).toEqual([]);
      expect(game.port.query({ type: 'Colony' })?.ants).toHaveLength(13);
    },
    SLOW_MS,
  );
});
