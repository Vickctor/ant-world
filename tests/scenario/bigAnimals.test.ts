import { GameContainer } from '@app/GameContainer';
import { TOAD_BALANCE } from '@content/balance/bigAnimals';
import type { DomainEvent } from '@domain/core/DomainEvent';
import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';

/** The toad, the lizard, the hedgehog and the squirrel (MV-05, ADR-0176): the game, headless. */
const SLOW_MS = 300_000;

function boot(difficulty: DifficultyId = 'normal') {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 2, phase: 'established', nest: 'ready', debug: true, workers: 200, difficulty },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  for (let k = 0; k < 1_800; k++) frames.frame(100);
  const events: DomainEvent[] = [];
  for (const type of ['AmbushFound', 'AmbushStruck', 'AmbushGone', 'RoamerCame'] as const) {
    game.port.on(type, (event) => events.push(event));
  }
  for (const type of ['AntDeparted', 'FoodAppeared'] as const) {
    game.port.on(type, (event) => events.push(event));
  }
  const of = (type: DomainEvent['type']) => events.filter((event) => event.type === type);
  const until = (done: () => boolean, most: number) => {
    for (let k = 0; k < most * 10 && !done(); k++) frames.frame(100);
    return done();
  };
  return { game, frames, of, until };
}

describe('the big animals (MV-05)', () => {
  it(
    'a toad by the way takes a few ants, and leaves by itself',
    () => {
      const { game, of, until } = boot();
      game.port.send({ type: 'DebugCallAmbush', kind: 'toad' });
      expect(until(() => of('AmbushFound').length > 0, 5)).toBe(true);
      expect(until(() => of('AmbushStruck').length > 0, 900)).toBe(true);
      expect(until(() => of('AmbushGone').length > 0, 4_000)).toBe(true);
      const eaten = of('AntDeparted').filter((e) => 'cause' in e && e.cause === 'toad');
      expect(eaten.length).toBeGreaterThan(0);
      expect(eaten.length).toBeLessThanOrEqual(TOAD_BALANCE.strike.atMost);
    },
    SLOW_MS,
  );

  it(
    'kills nobody in kid mode, and a lizard sits on a stone',
    () => {
      const { game, of, until } = boot('kid');
      game.port.send({ type: 'DebugCallAmbush', kind: 'toad' });
      game.port.send({ type: 'DebugCallAmbush', kind: 'lizard' });
      expect(until(() => of('AmbushFound').length > 1, 5)).toBe(true);
      expect(of('AmbushFound').map((e) => 'kind' in e && e.kind)).toEqual(['toad', 'lizard']);
      until(() => of('AmbushGone').length > 1, 1_500);
      expect(of('AntDeparted').filter((e) => 'cause' in e && e.cause === 'toad')).toEqual([]);
    },
    SLOW_MS,
  );

  it(
    'a squirrel passes through and lets an acorn fall, sooner or later',
    () => {
      const { game, of, until } = boot();
      const acorn = () => of('FoodAppeared').some((e) => 'kind' in e && e.kind === 'acorn');
      for (let k = 0; k < 12 && !acorn(); k++) {
        until(() => {
          game.port.send({ type: 'DebugCallRoamer', kind: 'squirrel' });
          return game.port.query({ type: 'Roamer' }) !== null;
        }, 5);
        until(() => game.port.query({ type: 'Roamer' }) === null, 90);
      }
      expect(of('RoamerCame').length).toBeGreaterThan(0);
      expect(acorn()).toBe(true);
    },
    SLOW_MS,
  );
});
