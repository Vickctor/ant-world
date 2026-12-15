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

  it(
    'settles a new aphid colony on the second dandelion, which gives honeydew and is saved (M2-08b)',
    () => {
      const first = boot();
      const fresh = (first.game.port as LocalSimulationPort).save(first.game.loop.pendingMs);
      // An old garden: the second dandelion has no aphids yet.
      expect(fresh.world.aphids?.map((c) => c.plant)).toEqual([0]);
      // The scouts have found the first colony (that takes them half an hour of play).
      const found = fresh.world.aphids?.map((c) => ({ ...c, known: true })) ?? null;
      const { game, frames } = resumeAt(
        { ...fresh, world: { ...fresh.world, aphids: found } },
        first.clock,
      );
      const herds = () => game.port.query({ type: 'Aphids' });
      frames.frames(2 * FPS);
      expect(stateOf(game, 'aphidColony')).toBe('open');
      game.port.send({ type: 'StartProject', upgrade: 'aphidColony' });
      game.port.send({ type: 'DebugSetBioScale', scale: TIME_BALANCE.debug.maxBioScale });
      for (let s = 0; s < 120 && stateOf(game, 'aphidColony') !== 'done'; s++) frames.frames(FPS);
      game.port.send({ type: 'DebugSetBioScale', scale: null });
      expect(stateOf(game, 'aphidColony')).toBe('done');
      for (let s = 0; s < 10 && herds()?.colonies.length !== 2; s++) frames.frames(FPS);
      const settled = herds()?.colonies.find((c) => c.plant === 1);
      expect(settled?.count).toBe(6);
      expect(settled?.known).toBe(true);
      const save = (game.port as LocalSimulationPort).save(game.loop.pendingMs);
      expect(save.world.aphids?.map((c) => c.plant)).toEqual([0, 1]);
    },
    SLOW_MS,
  );
});
