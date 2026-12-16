import { GameContainer } from '@app/GameContainer';
import type { SaveGame } from '@domain/sim/SaveGame';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from './fakePlatform';

/**
 * A second game loaded from `save` at the time of `at`, the saving game's clock, its first
 * frame drawn (M2-02b): driven frame by frame with the game that saved, it goes on exactly as
 * that one does. Its clock starts where `at` is, monotonic time too, so the frames' lengths
 * round alike.
 */
export function resumeAt(save: SaveGame, at: FakeClock) {
  const clock = new FakeClock();
  clock.wall = at.wall;
  clock.monotonic = at.monotonic;
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    {
      seed: 999,
      phase: 'founding',
      debug: true,
      resume: { game: save, copy: 0, problems: [], loadMs: 0 },
    },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  return { game, frames, clock };
}

/** The whole model's fingerprint. */
export function stateHash(game: GameContainer): number {
  return game.port.query({ type: 'StateHash' });
}
