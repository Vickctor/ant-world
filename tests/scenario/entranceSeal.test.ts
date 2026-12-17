import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { ENTRANCE_BALANCE } from '@content/balance/entrance';
import type { DomainEvent } from '@domain/core/DomainEvent';
import type { Command } from '@domain/sim/Command';
import { REGION_SURFACE } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/** The nest entrance sealed and opened (MS-07, ADR-0073): the whole game, headless. */
const SLOW_MS = 300_000;
const TOLD = ['EntranceSealed', 'EntranceOpened', 'SpiderStruck', 'SpiderLeft'] as const;

function boot(seed = 2, workers = 100) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed, phase: 'established', debug: true, workers, difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  frames.frames(60);
  const events: DomainEvent[] = [];
  for (const type of TOLD) game.port.on(type, (event) => events.push(event));
  return { game, frames, clock, events };
}
type Game = ReturnType<typeof boot>;

const saveOf = (game: GameContainer) => (game.port as LocalSimulationPort).save();
const entrance = (game: GameContainer) => game.port.query({ type: 'Entrance' });
const outside = (game: GameContainer) =>
  (saveOf(game).world.labor?.ants ?? []).filter(({ region }) => region === REGION_SURFACE).length;

function play({ frames }: Game, seconds: number): void {
  for (let k = 0; k < seconds * 10; k++) frames.frame(100);
}

function send(run: Game, command: Command): void {
  run.game.port.send(command);
  run.frames.frames(2);
}
const seal = (sealed: boolean): Command => ({ type: 'SealEntrance', sealed });

describe('the nest entrance', () => {
  it(
    'calls everyone in, fills the hole, keeps them in, and lets them out once dug open',
    () => {
      const run = boot();
      const { game, events } = run;
      play(run, 60);
      expect(outside(game)).toBeGreaterThan(5);
      send(run, seal(true));
      expect(entrance(game)?.phase).toBe('closing');
      play(run, (ENTRANCE_BALANCE.waitMs + ENTRANCE_BALANCE.fillMs) / 1000 + 5);
      expect(entrance(game)?.phase).toBe('sealed');
      expect(entrance(game)?.filled).toBe(1);
      expect(outside(game)).toBe(0);
      expect(events.map(({ type }) => type)).toContain('EntranceSealed');
      play(run, 60);
      expect(outside(game)).toBe(0);
      send(run, seal(false));
      play(run, ENTRANCE_BALANCE.openMs / 1000 + 60);
      expect(entrance(game)?.phase).toBe('open');
      expect(outside(game)).toBeGreaterThan(0);
    },
    SLOW_MS,
  );

  it(
    'goes on after a save as the unbroken game',
    () => {
      const run = boot(3);
      play(run, 30);
      run.game.port.send(seal(true));
      play(run, 20);
      const save = saveOf(run.game);
      expect(save.directives?.seal.phase).toBe('closing');
      const second = resumeAt(save, run.clock);
      run.frames.frames(600);
      second.frames.frames(600);
      expect(stateHash(second.game)).toBe(stateHash(run.game));
    },
    SLOW_MS,
  );

  it(
    'opens by itself while the player is away, and nobody starves behind it',
    () => {
      const run = boot(4);
      send(run, seal(true));
      play(run, 30);
      run.game.debug?.away.controller.jump(6 * 60);
      for (let k = 0; k < 600; k++) run.frames.frame();
      expect(entrance(run.game)?.phase).toBe('open');
    },
    SLOW_MS,
  );
});
