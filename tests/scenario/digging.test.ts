import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { CARRY_SOIL_CODE, STEP_DIG_SOIL, STEP_TO_MOUND, TASK_DIG } from '@domain/labor/AntAgents';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt } from '../support/resumeGame';
import { assignSplit } from '../support/shares';

/**
 * Digging the player's marks, end to end (M3-01, ADR-0053): the whole game, headless. A mark
 * by a chamber posts the digging job; diggers loosen pellets at the front, carry them out of
 * the entrance and drop them on the mound; the voxels go one by one, and the save keeps the
 * mark, the voxels begun and the mound, and the mound raises the ground (M3-01b). At 0%
 * nobody digs.
 */
const FPS = 60;
const SLOW_MS = 120_000;

function boot(seed = 5) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed, phase: 'established', debug: true },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  frames.frames(2 * FPS);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  frames.frames(1);
  return { game, frames, clock };
}

/** The first chamber of the slice, in grid voxels (x across, y up). */
const [chamber] = NEST_SLICE.chambers;
if (!chamber) throw new Error('a chamber expected');
const cx = chamber.centre[0];
const cy = NEST_SLICE.depthVoxels - 1 - chamber.centre[1];
/** A place right of the chamber, touching its side. */
const MARK = {
  type: 'MarkDig',
  x0: cx + chamber.radii[0] - 1,
  y0: cy - 2,
  x1: cx + chamber.radii[0] + 6,
  y1: cy + 2,
} as const;

const SPLIT = {
  forage: 15,
  tend: 10,
  clean: 5,
  dig: 20,
  scout: 5,
  nurse: 35,
  guard: 0,
  reserve: 10,
};

const digging = (game: GameContainer) => {
  const info = game.port.query({ type: 'Digging' });
  if (!info) throw new Error('digging expected');
  return info;
};

function count(game: GameContainer, of: (i: number) => boolean): number {
  const { agents } = game.work.labor;
  let n = 0;
  for (let i = 0; i < agents.count; i++) if (of(i)) n++;
  return n;
}

describe('digging', () => {
  it(
    'digs the marked place pellet by pellet, carries the soil out, and the save keeps it',
    () => {
      const { game, frames, clock } = boot();
      const told: DomainEvent[] = [];
      game.port.on('CommandRejected', (event) => told.push(event));
      assignSplit(game.port, SPLIT);
      game.port.send(MARK);
      frames.frames(2);
      expect(told).toEqual([]);
      const before = digging(game);
      expect(before.marks).toHaveLength(1);
      const mark = before.marks[0];
      if (!mark) throw new Error('a mark expected');
      expect(mark.leftVoxels).toBeGreaterThan(0);
      // The planner looks over the jobs once a second.
      frames.frames(2 * FPS);
      expect(game.work.dig.frontCount).toBeGreaterThan(0);
      expect(game.work.labor.jobs.find('dig', 0)).not.toBeNull();
      const { agents } = game.work.labor;
      let sawDigging = 0;
      let sawCarrying = 0;
      for (let s = 0; s < 20 * 60; s++) {
        frames.frames(FPS);
        sawDigging += count(game, (i) => agents.step[i] === STEP_DIG_SOIL);
        sawCarrying += count(
          game,
          (i) => agents.step[i] === STEP_TO_MOUND && agents.carryKind[i] === CARRY_SOIL_CODE,
        );
      }
      expect(sawDigging).toBeGreaterThan(0);
      expect(sawCarrying).toBeGreaterThan(0);
      const after = digging(game);
      expect(after.moundMm3).toBeGreaterThan(0);
      expect(after.marks[0]?.leftVoxels).toBeLessThan(mark.leftVoxels);
      // The soil lies on the ground around the entrance (M3-01b): all of it, none on the hole.
      const { terrain, blueprint } = game.world.ground;
      const raised = terrain.raised;
      if (!raised) throw new Error('raised ground expected');
      const { x: ex, z: ez } = blueprint.entrance;
      let volume = 0;
      let farthest = 0;
      for (let k = 0; k < raised.heights.length; k++) {
        const mm = raised.heights[k] ?? 0;
        if (mm === 0) continue;
        volume += mm * terrain.cellMm ** 2;
        const x = -terrain.halfMm + (k % raised.side) * terrain.cellMm;
        const z = -terrain.halfMm + Math.floor(k / raised.side) * terrain.cellMm;
        farthest = Math.max(farthest, Math.hypot(x - ex, z - ez));
        expect(Math.hypot(x - ex, z - ez)).toBeGreaterThanOrEqual(6);
      }
      expect(volume).toBeCloseTo(after.moundMm3, 3);
      expect(farthest).toBeLessThan(30);
      expect(raised.recentCount).toBeGreaterThan(0);
      // A save keeps the mark, the voxels begun and the mound, and goes on from them.
      const save = (game.port as LocalSimulationPort).save(game.loop.pendingMs);
      expect(save.world.digging?.marks).toHaveLength(1);
      expect(save.world.digging?.moundMm3).toBeCloseTo(after.moundMm3, 6);
      const again = resumeAt(save, clock);
      expect(again.game.port.query({ type: 'Digging' })?.moundMm3).toBeCloseTo(after.moundMm3, 6);
      expect(save.world.mound?.raised.length).toBeGreaterThan(0);
      expect([...(again.game.world.ground.terrain.raised?.heights ?? [])]).toEqual([
        ...raised.heights,
      ]);
      expect(again.game.port.query({ type: 'StateHash' })).toBe(
        game.port.query({ type: 'StateHash' }),
      );
    },
    SLOW_MS,
  );

  it(
    'leaves the marks alone at 0%, and takes a mark away on request',
    () => {
      const { game, frames } = boot();
      const told: DomainEvent[] = [];
      game.port.on('CommandRejected', (event) => told.push(event));
      assignSplit(game.port, { ...SPLIT, dig: 0, reserve: 30 });
      frames.frames(1);
      told.length = 0;
      game.port.send(MARK);
      // Through the roof, and outside the nest: refused.
      game.port.send({ ...MARK, y1: NEST_SLICE.depthVoxels - 1 });
      game.port.send({ ...MARK, x1: NEST_SLICE.widthVoxels });
      frames.frames(2);
      expect(told.map((event) => event.type === 'CommandRejected' && event.reason)).toEqual([
        'outside-nest',
        'outside-nest',
      ]);
      const { agents } = game.work.labor;
      for (let s = 0; s < 5 * 60; s++) {
        frames.frames(FPS);
        expect(count(game, (i) => agents.task[i] === TASK_DIG)).toBe(0);
      }
      expect(digging(game).moundMm3).toBe(0);
      const id = digging(game).marks[0]?.id ?? -1;
      game.port.send({ type: 'ClearDigMark', markId: id });
      frames.frames(2);
      expect(digging(game).marks).toEqual([]);
      frames.frames(FPS);
      expect(game.work.labor.jobs.find('dig', 0)).toBeNull();
    },
    SLOW_MS,
  );
});
