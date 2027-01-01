import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/** The nuptial flight (M6, ADR-0188): the whole game, headless, on a summer's day. */
const SLOW_MS = 300_000;

function boot(seed = 2) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed, phase: 'established', debug: true, workers: 100, difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  game.port.send({ type: 'DebugSetDate', dayOfYear: 200 });
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  // Young first, then grown: they can go.
  for (let k = 0; k < 2; k++) {
    game.port.send({ type: 'DebugRaiseAlates' });
    for (let n = 0; n < 5; n++) frames.frame(100);
  }
  return { game, frames, clock };
}
const saveOf = (game: GameContainer) => (game.port as LocalSimulationPort).save();

describe('a nuptial flight', () => {
  it(
    'ends with the year’s result, a stamp, a line in the chronicle and a page to read',
    () => {
      const { game, frames } = boot();
      const { flight } = game.journal;
      flight.refresh();
      expect(flight.getSnapshot().page?.stage).toBe('waiting');
      game.port.send({ type: 'StartFlight' });
      game.port.send({ type: 'DebugSetWorldScale', scale: 60 });
      for (let k = 0; k < 130; k++) frames.frame(100);
      const { world, progress, chronicle } = saveOf(game);
      const [result] = world.flight?.results ?? [];
      expect(result?.queensAway).toBeGreaterThanOrEqual(1);
      expect(progress?.stamps.earned.some(({ id }) => id === 'firstFlight')).toBe(true);
      expect(chronicle.entries.some(({ kind }) => kind === 'flight')).toBe(true);
      flight.refresh();
      expect(flight.getSnapshot().over).toEqual(result);
      flight.read();
      frames.frames(5);
      flight.refresh();
      expect(flight.getSnapshot().over).toBeNull();
      // The old queen stays, and life goes on.
      expect(game.port.query({ type: 'Queen' })).not.toBeNull();
    },
    SLOW_MS,
  );

  it(
    'goes on after a save as the unbroken game',
    () => {
      const run = boot(3);
      run.game.port.send({ type: 'StartFlight' });
      // Round steps, so that both games' ticks fall on the same frames.
      for (let k = 0; k < 60; k++) run.frames.frame(100);
      const save = saveOf(run.game);
      expect(save.world.flight?.swarm).not.toBeNull();
      const second = resumeAt(save, run.clock);
      run.frames.frames(300);
      second.frames.frames(300);
      expect(stateHash(second.game)).toBe(stateHash(run.game));
    },
    SLOW_MS,
  );
});
