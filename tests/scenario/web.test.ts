import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/** The web spider (M7-06, ADR-0130): the whole game, headless. */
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
  // The aphids must be known for the ants to have a way to them.
  for (let k = 0; k < 60_000 && !known(game); k++) frames.frame(100);
  game.port.send({ type: 'DebugSpinWeb' });
  frames.frames(10);
  return { game, frames, clock };
}
const known = (game: GameContainer) =>
  game.port.query({ type: 'Aphids' })?.colonies.some((colony) => colony.known) ?? false;

describe('a web across the way', () => {
  it(
    'catches gatherers, and the squad from the card tears it down',
    () => {
      const { game, frames } = boot();
      const web = game.port.query({ type: 'Web' });
      expect(web).not.toBeNull();
      let struck = 0;
      game.port.on('SpiderStruck', () => struck++);
      for (let k = 0; k < 24_000 && struck === 0; k++) frames.frame(100);
      expect(struck).toBeGreaterThan(0);
      let torn: boolean | null = null;
      game.port.on('WebGone', (event) => {
        torn = event.torn;
      });
      game.journal.web.refresh();
      expect(game.journal.web.getSnapshot().card?.answers).toContain('tear');
      game.journal.web.answer('tear');
      for (let k = 0; k < 9_000 && torn === null; k++) frames.frame(100);
      expect(torn).toBe(true);
      expect(game.port.query({ type: 'Squads' })?.squads).toHaveLength(0);
    },
    SLOW_MS,
  );

  it(
    'goes on after a save as the unbroken game',
    () => {
      const run = boot(3);
      for (let k = 0; k < 600; k++) run.frames.frame(100);
      const save = (run.game.port as LocalSimulationPort).save();
      expect(save.world.webs?.web).not.toBeNull();
      const second = resumeAt(save, run.clock);
      run.frames.frames(300);
      second.frames.frames(300);
      expect(stateHash(second.game)).toBe(stateHash(run.game));
    },
    SLOW_MS,
  );
});
