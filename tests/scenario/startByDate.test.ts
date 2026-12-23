import { GameContainer } from '@app/GameContainer';
import { START_BALANCE } from '@content/balance/start';
import { FixedOffsetCalendar } from '@domain/time/Calendar';
import { startKind } from '@domain/time/startKind';
import { describe, expect, it } from 'vitest';
import { FakeClock, ManualFrames } from '../support/fakePlatform';

const FPS = 60;
const SLOW_MS = 600_000;
const DAY_MS = 86_400_000;

/** A new game of the real calendar on day `yearDay` of 2027. */
function boot(yearDay: number) {
  const clock = new FakeClock();
  clock.wall = Date.UTC(2027, 0, 1, 10) + yearDay * DAY_MS;
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 5, phase: 'established', debug: true, nest: 'fresh', year: 'real', byDate: true },
    // The real date from the clock: the still test calendar is always June.
    { wallClock: clock, frames, calendar: new FixedOffsetCalendar(0) },
  );
  game.start();
  frames.frame(0);
  frames.frames(FPS);
  return { game, frames };
}

const phaseOf = (game: GameContainer) => game.port.query({ type: 'Time' }).phase;
const workersOf = (game: GameContainer) =>
  game.port.query({ type: 'Colony' })?.ants.filter((a) => a.caste === 'worker').length ?? 0;

describe('a new game by the date (M10-09)', () => {
  it('knows the three starts of the year', () => {
    expect([startKind(160), startKind(200), startKind(300), startKind(10), startKind(100)]).toEqual(
      ['summer', 'founding', 'small', 'small', 'small'],
    );
  });

  it('starts a small colony outside the summer', () => {
    const { game } = boot(300);
    expect(phaseOf(game)).toBe('established');
    expect(workersOf(game)).toBe(START_BALANCE.small.workers);
  });

  it(
    'founds in late summer: a lone queen, then her first workers in 15 to 20 minutes',
    () => {
      const { game, frames } = boot(200);
      expect(phaseOf(game)).toBe('landing');
      expect(workersOf(game)).toBe(0);
      let minutes = 0;
      while (phaseOf(game) !== 'established' && minutes < 30) {
        frames.frames(60 * FPS);
        minutes++;
      }
      expect(minutes).toBeGreaterThanOrEqual(15);
      expect(minutes).toBeLessThanOrEqual(20);
      expect(workersOf(game)).toBeGreaterThan(0);
    },
    SLOW_MS,
  );
});
