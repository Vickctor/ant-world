import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import type { SaveRepository } from '@application/ports/SaveRepository';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { STEP_CARRY_BUILD_SOIL, TASK_TEND } from '@domain/labor/AntAgents';
import type { SaveGame } from '@domain/sim/SaveGame';
import { REGION_SURFACE } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/**
 * The covered trail, end to end (M8-02, ADR-0146): the whole game, headless. The diggers build a
 * roof over the player's trail of the mound's soil; under it the tenders go out in rain, too.
 */
const FPS = 60;
const MINUTE = 60 * FPS;
const SLOW_MS = 300_000;
const BOW = [70, 10, 106, -15, 112, -66] as const;

function boot(pellets = 2_000) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const saves: SaveGame[] = [];
  const repository: SaveRepository = {
    load: () => Promise.resolve({ kind: 'empty' }),
    save: (save) => {
      saves.push(save);
      return Promise.resolve({ bytes: 1 });
    },
  };
  const game = new GameContainer(
    { seed: 7, phase: 'established', debug: true, workers: 60, difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR, saves: repository },
  );
  game.start();
  frames.frame(0);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  if (pellets > 0) game.port.send({ type: 'DebugAddSoil', pellets });
  game.port.send({ type: 'DrawTrail', points: BOW });
  frames.frames(3 * MINUTE);
  const told: DomainEvent[] = [];
  game.port.on('TrailCovered', (event) => told.push(event));
  game.port.on('CommandRejected', (event) => told.push(event));
  return { game, frames, clock, saves, told };
}

const saveOf = (game: GameContainer) => (game.port as LocalSimulationPort).save();
const trailOf = (game: GameContainer) => saveOf(game).directives?.trails[0];
const roofOf = (game: GameContainer) => trailOf(game)?.roof ?? null;

/** The tenders outside now. */
function tendersOut(game: GameContainer): number {
  const { agents, moves } = game.work.labor;
  let out = 0;
  for (let i = 0; i < agents.count; i++) {
    if (agents.task[i] === TASK_TEND && moves.region[i] === REGION_SURFACE) out++;
  }
  return out;
}

/** The most tenders seen outside over `minutes`, once those out when it began are home. */
function mostOut({ game, frames }: ReturnType<typeof boot>, minutes: number): number {
  frames.frames(12 * MINUTE);
  let most = 0;
  for (let s = 0; s < minutes * 6; s++) {
    frames.frames(10 * FPS);
    most = Math.max(most, tendersOut(game));
  }
  return most;
}

function cover(run: ReturnType<typeof boot>): void {
  run.game.port.send({ type: 'CoverTrail', slot: 1 });
  for (let m = 0; m < 240 && !run.told.length; m += 5) run.frames.frames(5 * MINUTE);
  expect(run.told).toEqual([{ type: 'TrailCovered', slot: 1 }]);
}

describe('the covered trail', () => {
  it(
    'is built of the mound’s soil, and leads the tenders out in rain',
    () => {
      const run = boot();
      const { game, frames } = run;
      const soil = game.work.mound.stockMm3;
      cover(run);
      expect(game.work.mound.stockMm3).toBeLessThan(soil);
      expect(game.work.labor.trips.save().build.count).toBeGreaterThan(100);
      game.port.send({ type: 'DebugSetWeather', kind: 'rain' });
      expect(mostOut(run, 20)).toBeGreaterThan(0);
      frames.frames(60 * MINUTE);
      expect(trailOf(game)?.strength).toBeGreaterThan(0);

      const bare = boot();
      bare.game.port.send({ type: 'DebugSetWeather', kind: 'rain' });
      expect(mostOut(bare, 8)).toBe(0);
    },
    SLOW_MS,
  );

  it(
    'waits for soil, and nobody builds without it',
    () => {
      const { game, frames, told } = boot(0);
      game.port.send({ type: 'CoverTrail', slot: 1 });
      frames.frames(20 * MINUTE);
      expect(roofOf(game)).toBe(0);
      expect(game.port.query({ type: 'Trails' })?.building).toBe(false);
      game.port.send({ type: 'CoverTrail', slot: 1 });
      game.port.send({ type: 'CoverTrail', slot: 2 });
      frames.frames(2);
      expect(told.map((event) => 'reason' in event && event.reason)).toEqual([
        'no-change',
        'not-found',
      ]);
    },
    SLOW_MS,
  );

  it(
    'goes on being built after loading just as in the game that was saved',
    async () => {
      const { game, frames, clock, saves } = boot();
      game.port.send({ type: 'CoverTrail', slot: 1 });
      const { agents } = game.work.labor;
      const carried = () => agents.step.subarray(0, agents.count).includes(STEP_CARRY_BUILD_SOIL);
      for (let s = 0; s < 600 && !carried(); s++) frames.frames(FPS);
      expect(carried()).toBe(true);
      await game.saves?.saveNow();
      const save = saves.at(-1);
      if (!save) throw new Error('the game was saved');
      const second = resumeAt(save, clock);
      for (let s = 0; s < 120; s++) {
        frames.frames(FPS);
        second.frames.frames(FPS);
        expect(stateHash(second.game)).toBe(stateHash(game));
      }
      expect(roofOf(second.game)).toBeGreaterThan(0);
    },
    SLOW_MS,
  );

  it(
    'is built while the player is away too',
    () => {
      const { game, frames } = boot();
      game.port.send({ type: 'CoverTrail', slot: 1 });
      frames.frames(2);
      game.debug?.away.controller.jump(120);
      frames.frames(2 * FPS);
      expect(roofOf(game)).toBeGreaterThan(20);
    },
    SLOW_MS,
  );
});
