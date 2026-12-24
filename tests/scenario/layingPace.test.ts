import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import type { LayingPace } from '@domain/colony/Rearing';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';

/** The pace of laying, end to end (M8-01a, ADR-0110): the whole game, headless. */
function boot(pace: LayingPace) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 3, phase: 'established', debug: true },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  game.journal.queen.setPace(pace);
  frames.frames(120);
  return { game, frames };
}

const young = (game: GameContainer) => {
  const brood = game.port.query({ type: 'Brood' });
  return (brood?.eggs ?? 0) + (brood?.larvae ?? 0) + (brood?.pupae ?? 0);
};

describe('the pace of laying', () => {
  it('reaches the queen’s page and the save', () => {
    const { game } = boot('plentiful');
    game.journal.queen.refresh();
    expect(game.journal.queen.getSnapshot().page?.pace).toBe('plentiful');
    const save = (game.port as LocalSimulationPort).save();
    expect(save.world.colony?.rearing).toMatchObject({ pace: 'plentiful' });
    game.dispose();
  });

  it('counts while the player is away too: more young at a higher pace', () => {
    // Before the brood chamber fills up: then every pace gives as many.
    const youngAfter = (pace: LayingPace) => {
      const { game, frames } = boot(pace);
      game.debug?.away.controller.jump(4 * 60);
      frames.frame();
      const count = young(game);
      game.dispose();
      return count;
    };
    const [few, usual, many] = [
      youngAfter('restrained'),
      youngAfter('usual'),
      youngAfter('plentiful'),
    ];
    expect(few).toBeLessThan(usual);
    expect(many).toBeGreaterThan(usual);
  });
});
