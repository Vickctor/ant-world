import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import type { SaveGame } from '@domain/sim/SaveGame';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/** The forest's special areas (M7-07, ADR-0131): the whole game, headless. */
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
  return { game, frames, clock };
}

const place = (game: GameContainer) =>
  game.port.query({ type: 'Wilds' }).find(({ id }) => id === 'rottenLog');
const buildingOf = (game: GameContainer) => game.port.query({ type: 'Upgrades' })?.building;
const saveOf = (game: GameContainer) => (game.port as LocalSimulationPort).save();

/** `save` with the log's passage cleared. */
function withPassage(save: SaveGame): SaveGame {
  const copy = structuredClone(save) as unknown as {
    world: { colony: { projects: { building: null; levels: Record<string, number> } } };
  };
  copy.world.colony.projects.building = null;
  copy.world.colony.projects.levels.logPassage = 1;
  return copy as unknown as SaveGame;
}

/** The passage found, a trail walked to it. */
function ledTo() {
  const { game, frames, clock } = boot();
  expect(place(game)?.found).toBe(false);
  game.port.send({ type: 'DebugFindWilds' });
  for (let k = 0; k < 20; k++) frames.frame(100);
  const { x, z } = place(game)?.passage ?? { x: 0, z: 0 };
  const { entrance } = game.world.ground.blueprint;
  const points = Array.from({ length: 13 }, (_, k) => k / 12).flatMap((t) => [
    entrance.x + (x - entrance.x) * t,
    entrance.z + (z - entrance.z) * t,
  ]);
  return { game, frames, clock, points };
}

describe('the rotting log', () => {
  it(
    'opens only once a trail leads to its passage',
    () => {
      const { game, frames, points } = ledTo();
      expect(place(game)).toMatchObject({ found: true, trail: false });
      game.port.send({ type: 'DebugAddPoints', points: 5 });
      game.port.send({ type: 'StartProject', upgrade: 'logPassage' });
      for (let k = 0; k < 10; k++) frames.frame(100);
      expect(buildingOf(game)).toBeNull();
      game.port.send({ type: 'DrawTrail', points });
      for (let k = 0; k < 12_000 && !place(game)?.trail; k++) frames.frame(100);
      expect(place(game)?.trail).toBe(true);
      game.port.send({ type: 'StartProject', upgrade: 'logPassage' });
      for (let k = 0; k < 10; k++) frames.frame(100);
      expect(buildingOf(game)).toBe('logPassage');
    },
    SLOW_MS,
  );

  it(
    'lets the player open only one of the areas at a time',
    () => {
      const { game, frames, points } = ledTo();
      const { entrance } = game.world.ground.blueprint;
      const slope = game.port.query({ type: 'Wilds' }).find(({ id }) => id === 'sandSlope');
      const { x, z } = slope?.passage ?? { x: 0, z: 0 };
      const other = Array.from({ length: 13 }, (_, k) => k / 12).flatMap((t) => [
        entrance.x + (x - entrance.x) * t,
        entrance.z + (z - entrance.z) * t,
      ]);
      game.port.send({ type: 'DebugAddPoints', points: 5 });
      game.port.send({ type: 'DrawTrail', points });
      game.port.send({ type: 'DrawTrail', points: other });
      const led = () => game.port.query({ type: 'Wilds' }).filter(({ trail }) => trail).length;
      for (let k = 0; k < 12_000 && led() < 2; k++) frames.frame(100);
      expect(led()).toBe(2);
      game.port.send({ type: 'StartProject', upgrade: 'slopePassage' });
      game.port.send({ type: 'StartProject', upgrade: 'logPassage' });
      for (let k = 0; k < 10; k++) frames.frame(100);
      expect(buildingOf(game)).toBe('slopePassage');
    },
    SLOW_MS,
  );

  it(
    'opened, its grubs are carried home, and it is saved as it is',
    () => {
      const { game, clock } = ledTo();
      const { game: opened, frames } = resumeAt(withPassage(saveOf(game)), clock);
      for (let k = 0; k < 20; k++) frames.frame(100);
      expect(place(opened)?.open).toBe(true);
      const food = () => opened.port.query({ type: 'Food' })?.items ?? [];
      const first = food().find(({ kind }) => kind === 'woodGrubs');
      expect(first).toBeDefined();
      const left = () =>
        opened.port.query({ type: 'FoodItem', id: first?.id ?? 0 })?.left.proteinMg ?? 0;
      const whole = left();
      for (let k = 0; k < 36_000 && left() >= whole; k++) frames.frame(100);
      expect(left()).toBeLessThan(whole);
    },
    SLOW_MS,
  );

  it(
    'goes on from a save as if it never stopped',
    () => {
      const first = ledTo();
      const { game, frames, clock } = resumeAt(withPassage(saveOf(first.game)), first.clock);
      for (let k = 0; k < 20; k++) frames.frame(100);
      const second = resumeAt(saveOf(game), clock);
      frames.frames(300);
      second.frames.frames(300);
      expect(place(second.game)?.open).toBe(true);
      expect(stateHash(second.game)).toBe(stateHash(game));
    },
    SLOW_MS,
  );
});
