import { GameContainer } from '@app/GameContainer';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';

/**
 * The absence's budget (docs/ARCHITECTURE.md "Teljesítménykeret", M2-05): 72 hours of a
 * 300-worker colony caught up within 150 ms. A CI runner is shared and three to four times as
 * slow (2026-12-18: 479 ms there for 127 ms here), so it gets four times the budget; `pnpm test`
 * on a dev machine holds the real one.
 */
const BUDGET_MS = process.env.CI ? 600 : 150;

describe('catching up 72 hours', () => {
  it(`takes at most ${BUDGET_MS} ms for 300 workers`, () => {
    const clock = new FakeClock();
    const frames = new ManualFrames(clock);
    const game = new GameContainer(
      { seed: 7, phase: 'established', debug: true, workers: 300 },
      { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
    );
    game.start();
    frames.frame(0);
    frames.frames(600);
    // A first, shorter absence warms the code up, as a game running for a while would be.
    game.debug?.away.controller.jump(8 * 60);
    frames.frame();
    const best = [0, 1, 2].reduce((fastest) => {
      game.debug?.away.controller.jump(72 * 60);
      const start = performance.now();
      frames.frame();
      const ms = performance.now() - start;
      frames.frames(60);
      return Math.min(fastest, ms);
    }, Number.POSITIVE_INFINITY);
    // Five-minute steps; under the cap (120 h since MJ-01) a begun step counts too.
    expect(game.catchUp.gaps.last?.plan.steps).toBeGreaterThanOrEqual(864);
    expect(best).toBeLessThanOrEqual(BUDGET_MS);
  }, 120_000);
});
