import { GameContainer } from '@app/GameContainer';
import type { SaveRepository } from '@application/ports/SaveRepository';
import type { SaveGame } from '@domain/sim/SaveGame';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';

/**
 * The forest's rare materials, end to end (M5-05a): the whole game, headless. The colony's own
 * foragers leave a bead of resin alone; a squad is refused it without a treasury, and brings it
 * home into the treasury with one.
 */
const FPS = 60;
const MINUTE = 60 * FPS;
const SLOW_MS = 180_000;

function boot(resume: SaveGame | null = null, at: FakeClock | null = null, workers = 60) {
  const clock = new FakeClock();
  if (at) {
    clock.wall = at.wall;
    clock.monotonic = at.monotonic;
  }
  const frames = new ManualFrames(clock);
  const saves: SaveGame[] = [];
  const repository: SaveRepository = {
    load: () => Promise.resolve({ kind: 'empty' }),
    save: (game) => {
      saves.push(game);
      return Promise.resolve({ bytes: 1 });
    },
  };
  const options = resume
    ? {
        seed: 999,
        phase: 'founding' as const,
        debug: true,
        resume: { game: resume, copy: 0, problems: [], loadMs: 0 },
      }
    : {
        seed: 7,
        phase: 'established' as const,
        debug: true,
        workers,
        difficulty: 'normal' as const,
      };
  const game = new GameContainer(options, {
    wallClock: clock,
    frames,
    calendar: DAYTIME_CALENDAR,
    saves: repository,
  });
  game.start();
  frames.frame(0);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  frames.frames(2 * FPS);
  const rejected: string[] = [];
  game.port.on('CommandRejected', (event) => rejected.push(event.reason));
  return { game, frames, clock, saves, rejected };
}

/** The save of `first` with a treasury dug, played on. */
async function withTreasury(first: ReturnType<typeof boot>) {
  const save = await saved(first.game, first.saves);
  const zones = [...(save.world.zones ?? [])];
  zones.push({ purpose: 'treasury', x: 108, y: 62, radiusX: 4, radiusY: 2 });
  return boot({ ...save, world: { ...save.world, zones } }, first.clock);
}

function dropResin(game: GameContainer, frames: ManualFrames) {
  const before = new Set(game.port.query({ type: 'Food' })?.items.map((item) => item.id));
  game.port.send({ type: 'DebugDropFood', kind: 'resin' });
  game.port.send({ type: 'DebugSeeGarden' });
  frames.frames(2);
  const resin = game.port.query({ type: 'Food' })?.items.find((it) => !before.has(it.id));
  if (!resin) throw new Error('the resin was dropped');
  return resin;
}

const leftOf = (game: GameContainer, id: number) =>
  game.port.query({ type: 'Food' })?.items.find((item) => item.id === id)?.left ?? 0;

async function saved(game: GameContainer, saves: SaveGame[]): Promise<SaveGame> {
  await game.saves?.saveNow();
  const save = saves.at(-1);
  if (!save) throw new Error('the game was saved');
  return save;
}

describe('the forest’s rare materials (M5-05a)', () => {
  it(
    'are left alone by the foragers and refused to a squad while the nest has no treasury',
    () => {
      const { game, frames, rejected } = boot();
      const { id, x, z, left } = dropResin(game, frames);
      frames.frames(5 * MINUTE);
      expect(leftOf(game, id)).toBe(left);
      game.port.send({ type: 'FormSquad', x, z, foodId: id, count: 6 });
      frames.frames(2);
      expect(rejected).toEqual(['no-treasury']);
    },
    SLOW_MS,
  );

  it(
    'go into the treasury when a squad brings them home, and stay there in the save',
    async () => {
      const { game, frames, saves, rejected } = await withTreasury(boot());
      const { id, x, z, left } = dropResin(game, frames);
      game.port.send({ type: 'FormSquad', x, z, foodId: id, count: 6 });
      frames.frames(10 * MINUTE);
      expect(rejected).toEqual([]);
      expect(leftOf(game, id)).toBeLessThan(left);
      const after = await saved(game, saves);
      expect(after.world.colony?.treasury.resin).toBeGreaterThan(0);
      expect(after.world.colony?.treasury.needles).toBe(0);
    },
    SLOW_MS,
  );

  it(
    'a killed rare insect leaves chitin, which its hunters bring to the treasury (M5-05b)',
    async () => {
      const { game, frames, saves } = await withTreasury(boot(null, null, 120));
      const told: { prey: string | null; outcome: string }[] = [];
      game.port.on('HuntEnded', ({ prey, outcome }) => told.push({ prey, outcome }));
      game.port.send({ type: 'DebugCallPrey', kind: 'grub' });
      frames.frames(2);
      const before = await saved(game, saves);
      const preyId = before.world.prey?.items.find(({ kind }) => kind === 'grub')?.id;
      if (preyId === undefined) throw new Error('the grub came');
      const free = game.port.query({ type: 'Squads' })?.free ?? 0;
      expect(free).toBeGreaterThanOrEqual(26);
      game.port.send({ type: 'FormSquad', x: 0, z: 0, foodId: null, preyId, count: free });
      for (let k = 0; k < 40 && told.length === 0; k++) frames.frames(15 * FPS);
      expect(told).toEqual([{ prey: 'grub', outcome: 'killed' }]);
      const lying = game.port.query({ type: 'Food' })?.items.map(({ kind }) => kind);
      expect(lying).toEqual(expect.arrayContaining(['preyGrub', 'chitin']));
      expect(game.port.query({ type: 'Squads' })?.squads[0]?.food).toBe('chitin');
      frames.frames(8 * MINUTE);
      const after = await saved(game, saves);
      expect(after.world.colony?.treasury.chitin).toBeGreaterThan(0);
    },
    SLOW_MS,
  );
});
