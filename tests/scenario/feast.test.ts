import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import type { DomainEventOf } from '@domain/core/DomainEvent';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/** The great feast (M5-03b, ADR-0129): the whole game, headless. */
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
  for (let k = 0; k < 20; k++) frames.frame(100);
  return { game, frames, clock };
}
const saveOf = (game: GameContainer) => (game.port as LocalSimulationPort).save();

describe('a feast', () => {
  it(
    'is hauled home by the squad the card sends, and draws the spider',
    () => {
      const { game, frames } = boot();
      const fallen: DomainEventOf<'FeastFallen'>[] = [];
      const spiders: DomainEventOf<'SpiderCame'>[] = [];
      game.port.on('FeastFallen', (event) => fallen.push(event));
      game.port.on('SpiderCame', (event) => spiders.push(event));
      game.port.send({ type: 'DebugCallFeast' });
      frames.frames(10);
      expect(fallen).toHaveLength(1);
      game.journal.feast.refresh();
      expect(game.journal.feast.getSnapshot().card?.answers).toContain('haul');
      game.journal.feast.answer('haul');
      // Five minutes at life's pace: the squad is at it.
      for (let k = 0; k < 3_000; k++) frames.frame(100);
      const story = saveOf(game).world.story;
      expect(story?.feast?.takenMg).toBeGreaterThan(0);
      const before = spiders.length;
      game.port.send({ type: 'DebugSetWorldScale', scale: 60 });
      for (let k = 0; k < 900 && spiders.length === before; k++) frames.frame(100);
      expect(spiders.length).toBe(before + 1);
      expect(saveOf(game).world.story?.feast?.spiderAt ?? null).toBeNull();
    },
    SLOW_MS,
  );

  it(
    'goes on after a save as the unbroken game',
    () => {
      const run = boot(3);
      run.game.port.send({ type: 'DebugCallFeast' });
      run.game.port.send({ type: 'DebugSetWorldScale', scale: 60 });
      // Past the spider's coming, so it walks round the feast.
      for (let k = 0; k < 850; k++) run.frames.frame(100);
      const save = saveOf(run.game);
      expect(save.world.story?.feast).not.toBeNull();
      const second = resumeAt(save, run.clock);
      run.frames.frames(300);
      second.frames.frames(300);
      expect(stateHash(second.game)).toBe(stateHash(run.game));
    },
    SLOW_MS,
  );
});
