import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import type { Command } from '@domain/sim/Command';
import { yearDayOf } from '@domain/time/Season';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';

/**
 * The winter directives, end to end (M10-02): a picked winter chamber takes the young and the
 * queen, a thrifty colony eats less, and an entrance closed in the autumn opens in the spring.
 */
const FPS = 60;

function boot() {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 7, phase: 'established', debug: true, nest: 'ready', difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  // The garden's clock has to run before its date can be shifted.
  frames.frames(2 * FPS);
  const send = (command: Command) => {
    game.port.send(command);
    frames.frames(2);
  };
  return { game, frames, send };
}
type Run = ReturnType<typeof boot>;

const chambers = ({ game }: Run) => game.port.query({ type: 'Chambers' })?.chambers ?? [];
const save = ({ game }: Run) => (game.port as LocalSimulationPort).save();

function jumpTo(run: Run, month: number, day: number): void {
  run.send({ type: 'DebugSetDate', dayOfYear: yearDayOf(month, day) });
  run.game.debug?.away.controller.jump(60);
  run.frames.frame();
  run.frames.frames(FPS);
}

describe('the winter directives', { timeout: 120_000 }, () => {
  it('moves the young and the queen to the picked chamber for the winter', () => {
    const run = boot();
    jumpTo(run, 11, 20);
    const warmest = chambers(run).find((chamber) => chamber.winter);
    const other = chambers(run).find((chamber) => chamber.pickable && !chamber.winter);
    expect(other).toBeDefined();
    run.send({ type: 'SetWinterChamber', zone: other?.id ?? null });
    run.frames.frames(2 * FPS);
    expect(save(run).world.colony?.winterChoice).toBe(other?.id);
    const picked = chambers(run).find((chamber) => chamber.id === other?.id);
    expect(picked).toMatchObject({ chosen: true, queen: true });
    expect(picked?.winter).not.toBeNull();
    expect(chambers(run).find((chamber) => chamber.id === warmest?.id)?.winter).toBeNull();
  });

  it('eats less on a thinner ration', () => {
    const eaten = (level: 'full' | 'lean') => {
      const run = boot();
      run.send({ type: 'SetRation', level });
      const before = save(run).world.colony?.stores?.sugar ?? 0;
      run.game.debug?.away.controller.jump(6 * 60);
      run.frames.frame();
      return { used: before - (save(run).world.colony?.stores?.sugar ?? 0), run };
    };
    const lean = eaten('lean');
    expect(save(lean.run).world.colony?.ration).toBe('lean');
    expect(lean.used).toBeLessThan(eaten('full').used);
  });

  it('keeps an entrance closed in the autumn until the spring', () => {
    const run = boot();
    jumpTo(run, 10, 5);
    run.send({ type: 'SealEntrance', sealed: true });
    expect(save(run).directives?.seal.forWinter).toBe(true);
    jumpTo(run, 1, 15);
    expect(run.game.port.query({ type: 'Entrance' })?.phase).toBe('sealed');
    jumpTo(run, 4, 25);
    expect(run.game.port.query({ type: 'Entrance' })?.phase).toBe('open');
    expect(save(run).directives?.seal.forWinter).toBe(false);
  });
});
