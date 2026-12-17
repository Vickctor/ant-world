import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { TASK_DIG } from '@domain/labor/AntAgents';
import { REGION_NEST } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';
import { assignSplit } from '../support/shares';

/**
 * Digging while the player is away (M3-03, ADR-0076; the owner's choices of 2026-12-17): the
 * same front as live, so the marked place empties as it would; the soil goes onto the mound
 * round the entrance; the diggers' life stories count the pellets; the summary names the
 * places dug and the soil; back, the diggers stand at the front. In rain or with the
 * entrance sealed nobody digs.
 */
const FPS = 60;
const SLOW_MS = 300_000;

const [chamber] = NEST_SLICE.chambers;
if (!chamber) throw new Error('a chamber expected');
const cx = chamber.centre[0];
const cy = NEST_SLICE.depthVoxels - 1 - chamber.centre[1];
/** A place right of the first chamber, touching its side (voxels). */
const MARK = {
  type: 'MarkDig',
  x0: cx + chamber.radii[0] - 1,
  y0: cy - 2,
  x1: cx + chamber.radii[0] + 6,
  y1: cy + 2,
} as const;
/** A small one, dug out in a few hours. */
const SMALL = { ...MARK, x1: MARK.x0 + 2, y0: cy - 1, y1: cy } as const;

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

function boot(mark: typeof MARK | typeof SMALL = MARK) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 5, phase: 'established', debug: true },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  frames.frames(2 * FPS);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  assignSplit(game.port, SPLIT);
  game.port.send(mark);
  frames.frames(2 * FPS);
  return { game, frames, clock };
}

const digging = (game: GameContainer) => {
  const info = game.port.query({ type: 'Digging' });
  if (!info) throw new Error('digging expected');
  return info;
};

function pellets(game: GameContainer): number {
  let sum = 0;
  for (const ant of game.work.labor.agents.ants) sum += ant?.life.pellets ?? 0;
  return sum;
}

/** The raised ground's volume and how far from the entrance it reaches (mm³, mm). */
function mound(game: GameContainer): { volume: number; nearest: number; farthest: number } {
  const { terrain, blueprint } = game.world.ground;
  const raised = terrain.raised;
  if (!raised) throw new Error('raised ground expected');
  let volume = 0;
  let nearest = Number.POSITIVE_INFINITY;
  let farthest = 0;
  for (let k = 0; k < raised.heights.length; k++) {
    const mm = raised.heights[k] ?? 0;
    if (mm === 0) continue;
    volume += mm * terrain.cellMm ** 2;
    const x = -terrain.halfMm + (k % raised.side) * terrain.cellMm;
    const z = -terrain.halfMm + Math.floor(k / raised.side) * terrain.cellMm;
    const d = Math.hypot(x - blueprint.entrance.x, z - blueprint.entrance.z);
    nearest = Math.min(nearest, d);
    farthest = Math.max(farthest, d);
  }
  return { volume, nearest, farthest };
}

describe('digging while away', () => {
  it(
    'digs the marked place from its front, raises the mound and tells it',
    () => {
      const { game, frames } = boot();
      const before = digging(game);
      const left = before.marks[0]?.leftVoxels ?? 0;
      expect(left).toBeGreaterThan(0);
      const told = pellets(game);
      game.debug?.away.controller.jump(2 * 60);
      frames.frame();
      const after = digging(game);
      expect(after.marks[0]?.leftVoxels).toBeLessThan(left);
      expect(after.moundMm3).toBeGreaterThan(before.moundMm3 + 50);
      // On the ground round the entrance, where the walking diggers drop it, none on the hole.
      const raised = mound(game);
      expect(raised.volume).toBeCloseTo(after.moundMm3, 3);
      expect(raised.nearest).toBeGreaterThanOrEqual(6);
      expect(raised.farthest).toBeLessThan(30);
      // The diggers' life stories count the pellets, and the summary the soil.
      expect(pellets(game) - told).toBeGreaterThan(50);
      const absence = game.port.query({ type: 'Absence' });
      expect(absence?.soilMm3).toBeGreaterThan(50);
      expect(absence?.dug).toEqual([]);
    },
    SLOW_MS,
  );

  it(
    'puts the diggers back at the front, where they dig on',
    () => {
      const { game, frames } = boot();
      game.debug?.away.controller.jump(60);
      frames.frame();
      const { agents, moves } = game.work.labor;
      const dig = game.work.dig;
      const front = new Set<number>();
      for (let k = 0; k < dig.frontCount; k++) front.add(dig.stand(dig.front(k)));
      let atFront = 0;
      for (let i = 0; i < agents.count; i++) {
        if (moves.region[i] === REGION_NEST && front.has(moves.cell[i] ?? -1)) atFront++;
      }
      expect(atFront).toBeGreaterThan(0);
      frames.frames(FPS);
      let diggers = 0;
      for (let i = 0; i < agents.count; i++) if (agents.task[i] === TASK_DIG) diggers++;
      expect(diggers).toBeGreaterThan(0);
    },
    SLOW_MS,
  );

  it(
    'digs a small place out, and names it in the summary',
    () => {
      const { game, frames } = boot(SMALL);
      expect(digging(game).marks[0]?.leftVoxels).toBeGreaterThan(0);
      game.debug?.away.controller.jump(60);
      frames.frame();
      // The catch-up's events go to its summary, not to the views.
      expect(digging(game).marks).toEqual([]);
      expect(game.port.query({ type: 'Absence' })?.dug).toEqual([null]);
    },
    SLOW_MS,
  );

  it(
    'leaves the soil where it is in rain, and with the entrance sealed',
    () => {
      const wet = boot();
      wet.game.port.send({ type: 'DebugSetWeather', kind: 'rain' });
      wet.frames.frames(2 * FPS);
      const rained = digging(wet.game).moundMm3;
      wet.game.debug?.away.controller.jump(60);
      wet.frames.frame();
      expect(digging(wet.game).moundMm3).toBe(rained);

      const shut = boot();
      shut.game.port.send({ type: 'SealEntrance', sealed: true });
      shut.frames.frames(20 * 60 * FPS);
      const sealed = digging(shut.game).moundMm3;
      expect(shut.game.port.query({ type: 'Entrance' })?.phase).toBe('sealed');
      // Sealed with no rain, it opens by itself an hour after (MS-07): not yet.
      shut.game.debug?.away.controller.jump(20);
      shut.frames.frame();
      expect(shut.game.port.query({ type: 'Entrance' })?.phase).toBe('sealed');
      expect(digging(shut.game).moundMm3).toBe(sealed);
    },
    SLOW_MS,
  );

  it(
    'digs the same from the same save',
    () => {
      const { game, clock } = boot();
      const save = (game.port as LocalSimulationPort).save(game.loop.pendingMs);
      const runs = [resumeAt(save, clock), resumeAt(save, clock)];
      for (const run of runs) {
        run.game.debug?.away.controller.jump(90);
        run.frames.frame();
      }
      const [a, b] = runs;
      if (!a || !b) throw new Error('two runs expected');
      expect(digging(a.game).moundMm3).toBe(digging(b.game).moundMm3);
      expect(stateHash(a.game)).toBe(stateHash(b.game));
    },
    SLOW_MS,
  );
});
