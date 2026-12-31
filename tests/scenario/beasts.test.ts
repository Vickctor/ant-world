import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/** The antlion and the ladybird (MV-04, ADR-0175): the whole game, headless. */
const SLOW_MS = 300_000;

function boot(difficulty: DifficultyId = 'normal', seed = 2) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed, phase: 'established', nest: 'ready', debug: true, workers: 100, difficulty },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  for (let k = 0; k < 20; k++) frames.frame(100);
  const beasts = () => game.port.query({ type: 'Beasts' });
  const known = () =>
    game.port.query({ type: 'Aphids' })?.colonies.some((colony) => colony.known) ?? false;
  /** Plays until `done`, `most` seconds at the longest. */
  const until = (done: () => boolean, most: number) => {
    for (let k = 0; k < most * 10 && !done(); k++) frames.frame(100);
    return done();
  };
  return { game, frames, clock, beasts, known, until };
}

describe('the forest beasts (MV-04)', () => {
  it(
    'an antlion digs near the ants, is found, and the mark from its card leads them round',
    () => {
      const { game, frames, beasts, known, until } = boot();
      expect(until(known, 6_000)).toBe(true);
      game.port.send({ type: 'DebugCallAmbush', kind: 'antlion' });
      frames.frames(10);
      expect(beasts()?.ambushes).toHaveLength(1);
      expect(until(() => beasts()?.ambushes[0]?.known ?? false, 3_000)).toBe(true);
      const { beasts: cards } = game.journal;
      cards.refresh();
      expect(cards.getSnapshot().ambush).toMatchObject({ kind: 'antlion', canAvoid: true });
      cards.avoid();
      frames.frames(10);
      expect(beasts()?.ambushes[0]?.avoided).toBe(true);
      cards.refresh();
      expect(cards.getSnapshot().ambush).toBeNull();
    },
    SLOW_MS,
  );

  it(
    'a ladybird eats the aphids until the squad from its card drives it off',
    () => {
      const { game, frames, beasts, known, until } = boot();
      expect(until(known, 6_000)).toBe(true);
      game.port.send({ type: 'DebugCallLadybird' });
      frames.frames(10);
      expect(beasts()?.ladybird).not.toBeNull();
      let left: { eaten: number; driven: boolean } | null = null;
      game.port.on('LadybirdLeft', (event) => {
        left = event;
      });
      expect(until(() => (beasts()?.ladybird?.eaten ?? 0) > 0, 600)).toBe(true);
      game.journal.beasts.refresh();
      expect(game.journal.beasts.getSnapshot().ladybird?.canSend).toBe(true);
      game.journal.beasts.sendSquad();
      expect(until(() => left !== null, 600)).toBe(true);
      expect(left).toMatchObject({ driven: true });
    },
    SLOW_MS,
  );

  it(
    'a game saved with both of them goes on the same way',
    () => {
      const run = boot('normal', 3);
      expect(run.until(run.known, 6_000)).toBe(true);
      run.game.port.send({ type: 'DebugCallAmbush', kind: 'antlion' });
      run.game.port.send({ type: 'DebugCallLadybird' });
      // Whole steps only: the rest of one is not in this save.
      for (let k = 0; k < 5; k++) run.frames.frame(100);
      const save = (run.game.port as LocalSimulationPort).save();
      expect(save.world.ambushes?.list).toHaveLength(1);
      expect(save.world.ladybirds?.guest).not.toBeNull();
      const second = resumeAt(save, run.clock);
      for (let k = 0; k < 600; k++) {
        run.frames.frame(100);
        second.frames.frame(100);
      }
      expect(stateHash(second.game)).toBe(stateHash(run.game));
    },
    SLOW_MS,
  );
});
