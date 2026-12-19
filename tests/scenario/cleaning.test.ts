import { GameContainer, type GameOptions } from '@app/GameContainer';
import type {
  LoadResult,
  SaveRepository,
  SaveWriteReport,
} from '@application/ports/SaveRepository';
import { LABOR_BALANCE } from '@content/balance/labor';
import type { EpochMs } from '@domain/core/units';
import { CARRY_WASTE_CODE, STEP_TO_MIDDEN } from '@domain/labor/AntAgents';
import type { SaveGame } from '@domain/sim/SaveGame';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { assignSplit, outsideSplit } from '../support/shares';

/**
 * Cleaning the nest, end to end (M1-10, ADR-0028): the whole game, headless. Waste in the nest
 * posts the cleaning job; workers pick it up in the store chamber and carry it out onto the
 * midden, and the cleanliness meter fills again. At 0% nobody cleans; the rain sends a
 * cleaner back with its load; a save taken mid-trip goes on exactly like the unbroken run.
 */
class MemoryRepository implements SaveRepository {
  readonly saved: { game: SaveGame; savedAt: EpochMs }[] = [];

  load(): Promise<LoadResult> {
    return Promise.resolve({ kind: 'empty' });
  }

  save(game: SaveGame, savedAt: EpochMs): Promise<SaveWriteReport> {
    this.saved.push({ game, savedAt });
    return Promise.resolve({ bytes: 1 });
  }
}

const FPS = 60;
const MINUTE = 60 * FPS;
const SLOW_MS = 120_000;

/**
 * A started game. With `hold`, the weather is held fair once the garden's first hour has begun
 * (the climate's first run, a second in), so nobody shelters unless a test asks for rain.
 */
function boot(options: Partial<GameOptions> = {}, clock = new FakeClock(), hold = true) {
  const frames = new ManualFrames(clock);
  const saves = new MemoryRepository();
  const game = new GameContainer(
    { seed: 7, phase: 'established', debug: true, ...options },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR, saves },
  );
  game.start();
  frames.frame(0);
  frames.frames(5);
  if (hold) {
    frames.frames(2 * FPS);
    game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
    frames.frames(1);
  }
  return { game, frames, clock, saves };
}

const waste = (game: GameContainer) => {
  const info = game.port.query({ type: 'Waste' });
  if (!info) throw new Error('a colony expected');
  return info;
};

/** Ants carrying waste to the midden now. */
function carrying(game: GameContainer): number {
  const { agents } = game.work.labor;
  let n = 0;
  for (let i = 0; i < agents.count; i++) {
    if (agents.carryKind[i] === CARRY_WASTE_CODE && agents.step[i] === STEP_TO_MIDDEN) n++;
  }
  return n;
}

/** Runs until `ready` holds, a second at a time, for at most `limit` minutes. */
function until(frames: ManualFrames, ready: () => boolean, limit: number): void {
  for (let s = 0; s < limit * 60 && !ready(); s++) frames.frames(FPS);
  if (!ready()) throw new Error('it did not happen in time');
}

describe('cleaning the nest', () => {
  it(
    'carries the nest’s waste out to the midden, and the meter fills again',
    () => {
      const { game, frames } = boot();
      game.port.send({ type: 'DebugAddWaste', mg: 3 });
      frames.frames(FPS);
      expect(game.port.query({ type: 'Needs' })?.cleanliness.level).toBeLessThan(60);
      let most = 0;
      for (let s = 0; s < 4 * 60; s++) {
        frames.frames(FPS);
        most = Math.max(most, game.port.query({ type: 'Labor' })?.cleaners ?? 0);
      }
      expect(most).toBeGreaterThanOrEqual(1);
      expect(waste(game).nestMg).toBeLessThan(LABOR_BALANCE.clean.postAboveMg);
      expect(waste(game).middenMg).toBeGreaterThanOrEqual(3 - LABOR_BALANCE.clean.postAboveMg);
      const trips = game.port.query({ type: 'Labor' })?.trips.cleanNest;
      expect(trips?.count).toBeGreaterThanOrEqual(3);
      // A trip from the store chamber to the midden and back takes under two minutes.
      expect(trips?.meanMs).toBeLessThan(2 * 60_000);
      expect(game.port.query({ type: 'Needs' })?.cleanliness.level).toBeGreaterThan(85);
      game.dispose();
    },
    SLOW_MS,
  );

  it(
    'cleans while others forage: each work has its own place among the workers out',
    () => {
      const { game, frames } = boot();
      game.port.send({ type: 'DebugDropFood', kind: 'apple' });
      // The one scout finds it when it happens by: some patrols lead far (M7-02c2).
      until(frames, () => (game.port.query({ type: 'Labor' })?.haulers ?? 0) > 0, 20);
      game.port.send({ type: 'DebugAddWaste', mg: 2 });
      let both = false;
      for (let s = 0; s < 5 * 60 && waste(game).middenMg < 1.5; s++) {
        frames.frames(FPS);
        const labor = game.port.query({ type: 'Labor' });
        if ((labor?.haulers ?? 0) > 0 && (labor?.cleaners ?? 0) > 0) both = true;
      }
      expect(both).toBe(true);
      expect(waste(game).middenMg).toBeGreaterThanOrEqual(1.5);
      game.dispose();
    },
    SLOW_MS,
  );

  it(
    'leaves the waste in the nest while cleaning is at 0%',
    () => {
      const { game, frames } = boot();
      assignSplit(game.port, outsideSplit(50, 50, 0));
      game.port.send({ type: 'DebugAddWaste', mg: 3 });
      for (let s = 0; s < 5 * 60; s++) {
        frames.frames(FPS);
        expect(game.port.query({ type: 'Labor' })?.cleaners).toBe(0);
      }
      expect(waste(game).nestMg).toBeGreaterThanOrEqual(3);
      expect(waste(game).middenMg).toBe(0);
      // Turned back on, they clean.
      assignSplit(game.port, outsideSplit(40, 40, 20));
      until(frames, () => waste(game).middenMg > 0, 5);
      game.dispose();
    },
    SLOW_MS,
  );

  it(
    'brings the waste back in when it rains, and carries it out after',
    () => {
      const { game, frames } = boot();
      game.port.send({ type: 'DebugAddWaste', mg: 1 });
      until(frames, () => carrying(game) > 0, 3);
      const before = waste(game).middenMg;
      game.port.send({ type: 'DebugSetWeather', kind: 'rain' });
      frames.frames(2 * MINUTE);
      // Nobody out with waste in the rain; what was carried lies in the nest again.
      expect(carrying(game)).toBe(0);
      expect(waste(game).middenMg).toBe(before);
      expect(waste(game).nestMg).toBeGreaterThan(0.5);
      game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
      until(frames, () => waste(game).middenMg > before, 5);
      game.dispose();
    },
    SLOW_MS,
  );

  it(
    'goes on after a load exactly as if it had never stopped, a load of waste on the way',
    async () => {
      const clock = new FakeClock();
      // Seed 7 starts in a dry spell: no rain in the first minutes. Steps of 20 ms and frames
      // of 1/60 s line up again only every few frames; without the hold both games keep the
      // same rhythm, like the directives' run (scenario/directives.test.ts).
      const first = boot({}, clock, false);
      first.game.port.send({ type: 'DebugAddWaste', mg: 2 });
      until(first.frames, () => carrying(first.game) > 0, 3);
      await first.game.saves?.saveNow();
      const save = first.saves.saved.at(-1);
      if (!save) throw new Error('a save expected');
      const loads = save.game.world.labor?.ants.filter((ant) => ant.load?.kind === 'waste') ?? [];
      expect(loads.length).toBeGreaterThan(0);
      expect(loads[0]?.load?.wasteMg).toBeGreaterThan(0);
      expect(save.game.world.weather?.kind).not.toBe('rain');
      const secondClock = new FakeClock();
      secondClock.wall = clock.wall;
      const second = boot(
        { seed: 999, resume: { game: save.game, copy: 0, problems: [], loadMs: 0 } },
        secondClock,
        false,
      );
      const tick = (game: GameContainer) => game.port.query({ type: 'Time' }).tick;
      const lockstep = () => {
        while (tick(first.game) < tick(second.game)) first.frames.frame();
        while (tick(second.game) < tick(first.game)) second.frames.frame();
      };
      lockstep();
      for (let i = 0; i < 60; i++) {
        first.frames.frames(FPS);
        second.frames.frames(FPS);
        lockstep();
        expect(second.game.port.query({ type: 'StateHash' })).toBe(
          first.game.port.query({ type: 'StateHash' }),
        );
      }
      expect(waste(second.game).middenMg).toBeGreaterThan(0);
      first.game.dispose();
      second.game.dispose();
    },
    SLOW_MS,
  );
});
