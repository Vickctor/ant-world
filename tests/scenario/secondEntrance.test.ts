import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { WORKS_BALANCE } from '@content/balance/works';
import type { NestStart } from '@domain/nest/NestStart';
import { REGION_NEST, REGION_SURFACE } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt } from '../support/resumeGame';

/**
 * The second entrance, end to end (M8-04, ADR-0148): the whole game, headless. Marked on the
 * slice, dug by the walking ants or while away, then used by those it is nearer to.
 */
const FPS = 60;
const MINUTE = 60 * FPS;
const SLOW_MS = 300_000;
const COLUMN = 112;

function start(nest: NestStart = 'ready') {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 7, phase: 'established', debug: true, workers: 80, difficulty: 'normal', nest },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  frames.frames(2);
  return { game, frames, clock };
}

const save = (game: GameContainer) => (game.port as LocalSimulationPort).save();
const second = (game: GameContainer) => game.port.query({ type: 'Works' })?.secondEntrance ?? null;

/** Asks for a way out at `x`; why it was refused, or null. */
function mark({ game, frames }: ReturnType<typeof start>, x: number) {
  let refused: string | null = null;
  const stop = game.port.on('CommandRejected', ({ reason }) => {
    refused = reason;
  });
  game.port.send({ type: 'MarkEntrance', x });
  frames.frames(2);
  stop();
  return refused;
}

/** The game with the second way out there, as its save has it. */
function opened() {
  const parts = start();
  expect(mark(parts, COLUMN)).toBeNull();
  parts.game.debug?.away.controller.jump(20 * 60);
  parts.frames.frames(2 * FPS);
  expect(second(parts.game)).not.toBeNull();
  return parts;
}

describe('the second entrance', () => {
  it(
    'can be marked at either side of the nest, both starts, never near the first',
    () => {
      for (const nest of ['ready', 'fresh'] as const) {
        const open: number[] = [];
        for (let x = 6; x < 144; x += 4) if (mark(start(nest), x) === null) open.push(x);
        expect(open.some((x) => x < 75)).toBe(true);
        expect(open.some((x) => x > 75)).toBe(true);
        expect(open.every((x) => Math.abs(x - 75) >= 35)).toBe(true);
      }
    },
    SLOW_MS,
  );

  it(
    'is dug by the walking ants',
    () => {
      const parts = start();
      const { game, frames } = parts;
      expect(mark(parts, COLUMN)).toBeNull();
      expect(mark(parts, 30)).toBe('no-change');
      const mound = () => game.port.query({ type: 'Digging' })?.moundMm3 ?? 0;
      for (let m = 0; m < 60 && mound() < 20; m++) frames.frames(MINUTE);
      expect(mound()).toBeGreaterThanOrEqual(20);
      // They come to the shaft from below, not along the roof.
      const { dig } = game.work;
      const { sx, sy } = game.world.nest;
      expect(dig.frontCount).toBeGreaterThan(0);
      for (let k = 0; k < dig.frontCount; k++) {
        const y = Math.floor(dig.front(k) / sx) % sy;
        expect(y).toBeLessThan(sy - WORKS_BALANCE.secondEntrance.depthVoxels / 2);
      }
    },
    SLOW_MS,
  );

  it(
    'once dug, is walked by the ants, and a loaded game goes on as this one',
    () => {
      const { game, frames, clock } = opened();
      const data = save(game);
      expect(data.world.works?.secondEntrance).toBe(COLUMN);
      const other = resumeAt(data, clock);
      const door = second(game);
      if (!door) throw new Error('open');
      const { agents, moves } = game.work.labor;
      const at = new Float32Array(6);
      const was = Uint8Array.from(moves.region);
      let [throughSecond, throughFirst] = [0, 0];
      const crossings = () => {
        for (let i = 0; i < agents.count; i++) {
          const now = moves.region[i] ?? 0;
          if (now === REGION_SURFACE && was[i] === REGION_NEST) {
            game.work.surface.anchor(moves.cell[i] ?? 0, at, 0);
            const away = Math.hypot((at[0] ?? 0) - door.x, (at[2] ?? 0) - door.z);
            if (away < 30) throughSecond++;
            else throughFirst++;
          }
          was[i] = now;
        }
      };
      for (let f = 0; f < 10 * MINUTE; f += 6) {
        frames.frames(6);
        other.frames.frames(6);
        crossings();
      }
      // The store chamber is nearer to it, for food on that side.
      expect(throughSecond).toBeGreaterThan(10);
      expect(throughFirst).toBeGreaterThan(10);
      expect(save(other.game).world).toEqual(save(game).world);
    },
    SLOW_MS,
  );

  it(
    'lets the player’s ant in and out',
    () => {
      const { game } = opened();
      const door = second(game);
      if (!door) throw new Error('open');
      const { walk } = game.work;
      const frame = Float32Array.of(door.x + 12, 0, door.z, 0, 1, 0);
      const step = (region: number, dir: readonly number[]) =>
        walk.step(region, frame, Float32Array.from(dir), 0.5);
      let region: number = REGION_SURFACE;
      for (let k = 0; k < 60 && region === REGION_SURFACE; k++) region = step(region, [-1, 0, 0]);
      expect(region).toBe(REGION_NEST);
      const column = () => Math.floor((frame[0] ?? 0) / game.world.nest.voxelMm);
      expect(Math.abs(column() - COLUMN)).toBeLessThanOrEqual(2);
      for (let k = 0; k < 20; k++) region = step(region, [0, -1, 0]);
      expect(region).toBe(REGION_NEST);
      for (let k = 0; k < 60 && region === REGION_NEST; k++) region = step(region, [0, 1, 0]);
      expect(region).toBe(REGION_SURFACE);
      expect(Math.hypot((frame[0] ?? 0) - door.x, (frame[2] ?? 0) - door.z)).toBeLessThan(20);
    },
    SLOW_MS,
  );
});
