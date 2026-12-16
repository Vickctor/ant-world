import { GameContainer, type GameOptions } from '@app/GameContainer';
import type { WeatherKind } from '@domain/climate/Weather';
import { REGION_NEST } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';

/**
 * The weather, end to end (M1-09, ADR-0027): the whole game, headless. Rain sends the ants
 * outside home and keeps everyone in; the ground and then the nest get wet; when it stops,
 * the ants go out again.
 */
const FPS = 60;
const MINUTE = 60 * FPS;
const STRIDE = 10;
const SLOW_MS = 120_000;

function boot(options: Partial<GameOptions> = {}) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 42, phase: 'established', debug: true, ...options },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  frames.frames(5);
  return { game, frames };
}

function outside(game: GameContainer): number {
  const { agents, moves } = game.work.labor;
  let n = 0;
  for (let a = 0; a < agents.count; a++) if (moves.region[a] !== REGION_NEST) n++;
  return n;
}

function groundMoisture(game: GameContainer): number {
  const info = game.port.query({ type: 'Moisture' });
  if (!info) throw new Error('a garden has moisture');
  let sum = 0;
  for (const v of info.surface) sum += v;
  return sum / info.surface.length;
}

describe('the weather', () => {
  it(
    'sends the ants home in the rain, wets the ground, and lets them out when it stops',
    () => {
      const { game, frames } = boot();
      const debug = game.debug?.controller;
      if (!debug) throw new Error('the debug panel');
      const changes: WeatherKind[] = [];
      game.port.on('WeatherChanged', (event) => changes.push(event.kind));
      debug.setWeather('clear');
      debug.dropFood('biscuit');
      // Ants go out for the biscuit and to scout.
      let most = 0;
      for (let i = 0; i < (10 * MINUTE) / STRIDE && most < 3; i++) {
        frames.frames(STRIDE);
        most = Math.max(most, outside(game));
      }
      expect(most).toBeGreaterThanOrEqual(3);
      const dry = groundMoisture(game);

      debug.setWeather('rain');
      frames.frames(2);
      expect(changes).toContain('rain');
      expect(game.port.query({ type: 'Weather' })).toMatchObject({
        kind: 'rain',
        forced: 'rain',
        sheltering: true,
      });
      // Within a few minutes everyone is in…
      for (let i = 0; i < (5 * MINUTE) / STRIDE && outside(game) > 0; i++) frames.frames(STRIDE);
      expect(outside(game)).toBe(0);
      // …and stays in while it rains.
      for (let i = 0; i < (20 * MINUTE) / STRIDE; i++) {
        frames.frames(STRIDE);
        expect(outside(game)).toBe(0);
      }
      expect(groundMoisture(game)).toBeGreaterThan(dry + 0.1);
      // Rain drops lie about, though nobody has seen them yet (MS-04).
      game.port.send({ type: 'DebugSeeGarden' });
      frames.frames(2);
      const food = game.port.query({ type: 'Food' })?.items ?? [];
      expect(food.some((item) => item.kind === 'water')).toBe(true);

      debug.setWeather('clear');
      let again = 0;
      for (let i = 0; i < (15 * MINUTE) / STRIDE && again === 0; i++) {
        frames.frames(STRIDE);
        again = outside(game);
      }
      expect(again).toBeGreaterThan(0);
      game.dispose();
    },
    SLOW_MS,
  );
});
