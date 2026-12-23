import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import type { DomainEventOf } from '@domain/core/DomainEvent';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/** The cloudburst (M5-03a, ADR-0127): the whole game, headless. */
const SLOW_MS = 300_000;
type Game = ReturnType<typeof boot>;

function boot(seed = 2) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed, phase: 'established', debug: true, workers: 100, difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  // The weather begins with the climate's first run, a second in.
  for (let k = 0; k < 20; k++) frames.frame(100);
  const over: DomainEventOf<'CloudburstOver'>[] = [];
  game.port.on('CloudburstOver', (event) => over.push(event));
  return { game, frames, clock, over };
}

/** How much faster than life the garden's time runs while the storm comes and pours. */
const HASTE = 10;

/** Plays on until the storm has passed. */
function playOut({ game, frames, over }: Game): void {
  game.port.send({ type: 'DebugSetWorldScale', scale: HASTE });
  for (let k = 0; k < (4 * 36_000) / HASTE && over.length === 0; k++) frames.frame(100);
  game.journal.storm.refresh();
}
const saveOf = (game: GameContainer) => (game.port as LocalSimulationPort).save();
const moisture = (game: GameContainer) =>
  Math.max(...(saveOf(game).world.moisture?.nest.values.slice(0, 40 * 150) ?? [0]));

describe('a cloudburst', () => {
  it(
    'leaves a sealed nest dry, and floods an open one',
    () => {
      const sealed = boot();
      const open = boot();
      for (const run of [sealed, open]) run.game.port.send({ type: 'DebugCallCloudburst' });
      for (const run of [sealed, open]) run.frames.frames(10);
      sealed.game.journal.storm.refresh();
      expect(sealed.game.journal.storm.getSnapshot().card?.answers).toContain('seal');
      sealed.game.journal.storm.answer('seal');
      playOut(sealed);
      playOut(open);
      expect(sealed.over).toEqual([
        expect.objectContaining({ flooded: false, ants: 0, sugarMg: 0, proteinMg: 0 }),
      ]);
      expect(open.over[0]?.flooded).toBe(true);
      expect(open.over[0]?.sugarMg).toBeGreaterThan(0);
      expect(moisture(open.game)).toBeGreaterThan(moisture(sealed.game));
      const lines = (run: Game) =>
        (saveOf(run.game).chronicle.entries ?? []).filter(({ kind }) => kind === 'cloudburst');
      expect(lines(sealed).map(({ param }) => param)).toEqual(['dry']);
      expect(lines(open).map(({ param }) => param)).toEqual(['flooded']);
    },
    SLOW_MS,
  );

  it(
    'goes on after a save as the unbroken game',
    () => {
      const run = boot(3);
      run.game.port.send({ type: 'DebugCallCloudburst' });
      run.game.port.send({ type: 'DebugSetWorldScale', scale: HASTE });
      for (let k = 0; k < 36_000 / HASTE; k++) run.frames.frame(100);
      const save = saveOf(run.game);
      expect(save.world.weather?.storm).not.toBeNull();
      const second = resumeAt(save, run.clock);
      run.frames.frames(600);
      second.frames.frames(600);
      expect(stateHash(second.game)).toBe(stateHash(run.game));
    },
    SLOW_MS,
  );
});
