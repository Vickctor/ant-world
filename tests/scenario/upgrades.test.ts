import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { TIME_BALANCE } from '@content/balance/time';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { carryCode, STEP_CARRY_APHID } from '@domain/labor/AntAgents';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt } from '../support/resumeGame';

/**
 * The upgrades, end to end (M2-08, ADR-0049; the tree M5-04, ADR-0094): a stamp opens one and
 * earns the point it costs, the player starts it, the ants make it from the surplus, and the
 * save keeps its level.
 */
const FPS = 60;
const SLOW_MS = 30_000;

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

const itemOf = (game: GameContainer, id: string) =>
  game.port.query({ type: 'Upgrades' })?.items.find((item) => item.id === id);
const stateOf = (game: GameContainer, id: string) => itemOf(game, id)?.state;
const levelOf = (game: GameContainer, id: string) => itemOf(game, id)?.level ?? 0;

describe('upgrades', () => {
  it(
    'opens with its stamp, is paid with its point, is made from the surplus, and stays made',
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
      // The new stamp earned a point: the first level's price.
      expect(before?.points).toBeGreaterThanOrEqual(1);
      game.port.send(start);
      frames.frames(5);
      expect(stateOf(game, 'strongRecruit')).toBe('building');
      expect(stateOf(game, 'larvaFeast')).not.toBe('open');
      // A few biological days of the workers' time.
      game.port.send({ type: 'DebugSetBioScale', scale: TIME_BALANCE.debug.maxBioScale });
      for (let s = 0; s < 120 && levelOf(game, 'strongRecruit') < 1; s++) frames.frames(FPS);
      game.port.send({ type: 'DebugSetBioScale', scale: null });
      frames.frames(5);
      expect(levelOf(game, 'strongRecruit')).toBe(1);
      // Its second level can be made later.
      expect(stateOf(game, 'strongRecruit')).toBe('open');
      expect(told).toContainEqual({ type: 'UpgradeDone', upgrade: 'strongRecruit' });
      const save = (game.port as LocalSimulationPort).save(game.loop.pendingMs);
      expect(save.world.colony?.projects.levels.strongRecruit).toBe(1);
      const again = resumeAt(save, clock);
      expect(levelOf(again.game, 'strongRecruit')).toBe(1);
    },
    SLOW_MS,
  );

  it(
    'the tenders carry six aphids to the second dandelion, and the save keeps them (M2-08b, M2-08c)',
    () => {
      const { game, frames, herds } = madeAphidColony();
      // The first plant's tenders walk six aphids over, one at a time (M2-08c).
      const { agents } = game.work.labor;
      const aphidCode = carryCode('aphid');
      let carriers = 0;
      let seconds = 0;
      for (; seconds < 120 * 60 && newColony(herds) < 6; seconds++) {
        frames.frames(FPS);
        for (let a = 0; a < agents.count; a++) {
          if (agents.step[a] === STEP_CARRY_APHID && agents.carryKind[a] === aphidCode) carriers++;
        }
      }
      expect(carriers).toBeGreaterThan(0);
      expect(newColony(herds)).toBeGreaterThanOrEqual(6);
      expect(herds()?.colonies.find((c) => c.plant === 1)?.known).toBe(true);
      // The new colony's tending is posted as work.
      expect(game.work.labor.jobs.find('tendAphids', 1)).not.toBeNull();
      const save = (game.port as LocalSimulationPort).save(game.loop.pendingMs);
      expect(save.world.aphids?.map((c) => c.plant)).toEqual([0, 1]);
    },
    SLOW_MS,
  );

  it(
    'away, the tenders’ trips between the plants carry them in about the time the walking ants take (M2-08c)',
    () => {
      const { game, frames, herds } = madeAphidColony();
      let minutes = 0;
      for (; minutes < 240 && newColony(herds) < 6; minutes += 5) {
        game.debug?.away.controller.jump(5);
        frames.frame();
      }
      expect(newColony(herds)).toBe(6);
      // The walking ants take about 10 minutes (the test above).
      expect(minutes).toBeGreaterThanOrEqual(5);
      expect(minutes).toBeLessThanOrEqual(20);
      // One long absence carries them as the short ones do.
      const once = madeAphidColony();
      once.game.debug?.away.controller.jump(minutes + 10);
      once.frames.frame();
      expect(newColony(once.herds)).toBe(6);
    },
    SLOW_MS,
  );
});

/** Whole aphids on the second dandelion. */
function newColony(herds: () => { colonies: readonly { plant: number; count: number }[] } | null) {
  return herds()?.colonies.find((c) => c.plant === 1)?.count ?? 0;
}

/**
 * A garden whose scouts have found the first colony (that takes them half an hour of play), its
 * second dandelion still empty, and the aphid colony upgrade made.
 */
function madeAphidColony() {
  const first = boot();
  const fresh = (first.game.port as LocalSimulationPort).save(first.game.loop.pendingMs);
  expect(fresh.world.aphids?.map((c) => c.plant)).toEqual([0]);
  const found = fresh.world.aphids?.map((c) => ({ ...c, known: true })) ?? null;
  const { game, frames } = resumeAt(
    { ...fresh, world: { ...fresh.world, aphids: found } },
    first.clock,
  );
  const herds = () => game.port.query({ type: 'Aphids' });
  // A scout that finds them posts their job; the edited save skipped that.
  const { jobs } = game.work.labor;
  if (!jobs.find('tendAphids', 0)) jobs.post('tendAphids', 0, 4);
  frames.frames(2 * FPS);
  expect(stateOf(game, 'aphidColony')).toBe('open');
  game.port.send({ type: 'DebugAddPoints', points: 1 });
  game.port.send({ type: 'StartProject', upgrade: 'aphidColony' });
  game.port.send({ type: 'DebugSetBioScale', scale: TIME_BALANCE.debug.maxBioScale });
  for (let s = 0; s < 120 && levelOf(game, 'aphidColony') < 1; s++) frames.frames(FPS);
  game.port.send({ type: 'DebugSetBioScale', scale: null });
  expect(levelOf(game, 'aphidColony')).toBe(1);
  return { game, frames, herds };
}
