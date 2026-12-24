import { GameContainer } from '@app/GameContainer';
import { yearDayOf } from '@domain/time/Season';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';

/**
 * The aphids' winter (M4-02b, ADR-0081; the owner's choices of 2026-12-17): in the autumn cold
 * the garden's aphids die, leaving their eggs on the plant; the first warm spring day hatches
 * them, a colony the size of the autumn's eggs. The same while the player is away.
 */
const FPS = 60;

function boot() {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 5, phase: 'established', debug: true, difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  frames.frames(FPS);
  return { game, frames };
}

function away(game: GameContainer, frames: ManualFrames, hours: number): void {
  game.debug?.away.controller.jump(hours * 60);
  frames.frame();
  frames.frames(FPS);
}

const firstPlant = (game: GameContainer) =>
  game.port.query({ type: 'Aphids' })?.colonies.find((colony) => colony.plant === 0);

describe('the aphids’ winter', () => {
  it('leaves only eggs by late autumn, and hatches them in the spring', () => {
    const { game, frames } = boot();
    game.port.send({ type: 'DebugSetDate', dayOfYear: yearDayOf(11, 10) });
    frames.frames(FPS);
    const autumn = firstPlant(game)?.count ?? 0;
    expect(autumn).toBeGreaterThan(0);
    // Three days of wall time: about four weeks of the garden's year, into December.
    away(game, frames, 72);
    const winter = firstPlant(game);
    expect(winter?.count).toBe(0);
    // Left on the plant, or carried into the nest meanwhile (M10-01).
    expect((winter?.eggs ?? 0) + (winter?.stored ?? 0)).toBeGreaterThan(0);
    game.port.send({ type: 'DebugSetDate', dayOfYear: yearDayOf(4, 25) });
    frames.frames(FPS);
    away(game, frames, 24);
    const spring = firstPlant(game);
    expect([spring?.eggs, spring?.stored]).toEqual([0, 0]);
    expect(spring?.count ?? 0).toBeGreaterThanOrEqual(2);
  }, 120_000);
});
