import { GameContainer } from '@app/GameContainer';
import { MS_PER_DAY } from '@domain/core/units';
import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import { yearDayOf } from '@domain/time/Season';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';

/**
 * Overwintering (M4-02, ADR-0080; the owner's choices of 2026-12-17): the nest's chambers are
 * as warm as the soil at their depth; in the winter cold the colony burns a fraction of a
 * summer's food, nobody goes out, the young wait, and they die only where the mode lets them.
 */
const FPS = 60;
const JANUARY = yearDayOf(1, 15);

function boot(difficulty: DifficultyId = 'normal', dayOfYear: number | null = null) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 11, phase: 'established', debug: true, difficulty },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  // The climate's first run, once a second, starts the weather.
  frames.frames(FPS);
  if (dayOfYear !== null) {
    game.port.send({ type: 'DebugSetDate', dayOfYear });
    game.port.send({ type: 'DebugSetWeather', kind: 'overcast' });
    frames.frames(2 * FPS);
  }
  return { game, frames };
}

function away(game: GameContainer, frames: ManualFrames, hours: number): void {
  game.debug?.away.controller.jump(hours * 60);
  frames.frame();
  frames.frames(FPS);
}

const sugar = (game: GameContainer) => game.port.query({ type: 'Needs' })?.sugar.storeMg ?? 0;
const bioMs = (game: GameContainer) => game.port.query({ type: 'Time' })?.bioMs ?? 0;
const young = (game: GameContainer) => {
  const brood = game.port.query({ type: 'Brood' });
  return { eggs: brood?.eggs ?? 0, larvae: brood?.larvae ?? 0, pupae: brood?.pupae ?? 0 };
};

describe('overwintering', () => {
  it('keeps the nest cold in January and warm in summer, on the HUD and the chamber cards', () => {
    const summer = boot();
    expect(summer.game.port.query({ type: 'Season' })?.nestC ?? 0).toBeGreaterThan(15);
    const { game } = boot('normal', JANUARY);
    expect(game.port.query({ type: 'Season' })?.nestC ?? 99).toBeLessThan(5);
    for (const chamber of game.port.query({ type: 'Chambers' })?.chambers ?? []) {
      expect(chamber.tempC ?? 99).toBeLessThan(6);
    }
  });

  it('burns about a seventh of a summer’s food in winter, and nobody goes out', () => {
    const summer = boot();
    const summerDaily = summer.game.port.query({ type: 'Needs' })?.sugar.dailyMg ?? 0;
    const { game, frames } = boot('normal', JANUARY);
    const winterDaily = game.port.query({ type: 'Needs' })?.sugar.dailyMg ?? 0;
    expect(winterDaily / summerDaily).toBeLessThan(0.25);
    const before = { sugar: sugar(game), bio: bioMs(game) };
    away(game, frames, 6);
    const days = (bioMs(game) - before.bio) / MS_PER_DAY;
    const used = before.sugar - sugar(game);
    expect(sugar(game)).toBeGreaterThan(0);
    expect(used).toBeGreaterThan(0);
    // A summer's colony would have eaten `summerDaily` a day (its larvae too, which now wait).
    expect(used / (summerDaily * days)).toBeLessThan(0.25);
    // Nothing brought in: below 5 °C nobody went out.
    const absence = game.port.query({ type: 'Absence' });
    expect((absence?.sugarMg ?? 1) + (absence?.proteinMg ?? 1) + (absence?.foodUsed ?? 1)).toBe(0);
  }, 120_000);

  it('lets the young wait in normal mode, and the cold kill eggs and pupae in realistic', () => {
    const counted = (difficulty: DifficultyId) => {
      const { game, frames } = boot(difficulty, JANUARY);
      game.port.send({ type: 'DebugAddBrood', stage: 'egg', count: 20 });
      game.port.send({ type: 'DebugAddBrood', stage: 'pupa', count: 20 });
      frames.frames(FPS);
      const start = young(game);
      away(game, frames, 6);
      return { start, end: young(game) };
    };
    const normal = counted('normal');
    expect(normal.end).toEqual(normal.start);
    const realistic = counted('realistic');
    expect(realistic.end.larvae).toBe(realistic.start.larvae);
    expect(realistic.end.eggs + realistic.end.pupae).toBeLessThan(
      realistic.start.eggs + realistic.start.pupae,
    );
  }, 120_000);
});
