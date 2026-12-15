import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { TIME_BALANCE } from '@content/balance/time';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt } from '../support/resumeGame';

/**
 * The upgrades, end to end (M2-08, ADR-0049): a stamp opens one, the player starts it, the
 * ants make it from the surplus, and the save keeps it made.
 */
const FPS = 60;
const SLOW_MS = 120_000;

function boot() {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 3, phase: 'established', debug: true },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  frames.frames(2 * FPS);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  return { game, frames, clock };
}

const stateOf = (game: GameContainer, id: string) =>
  game.port.query({ type: 'Upgrades' })?.items.find((item) => item.id === id)?.state;

describe('upgrades', () => {
  it(
    'opens with its stamp, is made from the surplus, and stays made',
    () => {
      const { game, frames, clock } = boot();
      const told: DomainEvent[] = [];
      game.port.on('CommandRejected', (event) => told.push(event));
      game.port.on('UpgradeDone', (event) => told.push(event));
      const start = { type: 'StartProject', upgrade: 'strongRecruit' } as const;
      expect(stateOf(game, 'strongRecruit')).toBe('locked');
      game.port.send(start);
      frames.frames(5);
      expect(told).toContainEqual({
        type: 'CommandRejected',
        command: 'StartProject',
        reason: 'locked',
      });
      // The scouts find and taste an insect: its stamp opens the stronger recruitment.
      game.port.send({ type: 'DebugDropFood', kind: 'insect' });
      for (let s = 0; s < 120 && stateOf(game, 'strongRecruit') === 'locked'; s++)
        frames.frames(FPS);
      expect(stateOf(game, 'strongRecruit')).toBe('open');
      const before = game.port.query({ type: 'Upgrades' });
      expect(before?.surplusSugarMg).toBeGreaterThan(4);
      game.port.send(start);
      frames.frames(5);
      expect(stateOf(game, 'strongRecruit')).toBe('building');
      expect(stateOf(game, 'larvaFeast')).not.toBe('open');
      // A few biological days of the workers' time.
      game.port.send({ type: 'DebugSetBioScale', scale: TIME_BALANCE.debug.maxBioScale });
      for (let s = 0; s < 120 && stateOf(game, 'strongRecruit') !== 'done'; s++) frames.frames(FPS);
      game.port.send({ type: 'DebugSetBioScale', scale: null });
      frames.frames(5);
      expect(stateOf(game, 'strongRecruit')).toBe('done');
      expect(told).toContainEqual({ type: 'UpgradeDone', upgrade: 'strongRecruit' });
      const save = (game.port as LocalSimulationPort).save(game.loop.pendingMs);
      expect(save.world.colony?.projects.progress.strongRecruit).toBe(1);
      const again = resumeAt(save, clock);
      expect(stateOf(again.game, 'strongRecruit')).toBe('done');
    },
    SLOW_MS,
  );
});
