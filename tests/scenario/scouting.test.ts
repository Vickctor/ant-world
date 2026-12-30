import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { LABOR_BALANCE } from '@content/balance/labor';
import { FOREST } from '@content/blueprints/forest';
import type { SaveGame } from '@domain/sim/SaveGame';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/** Scouting and hidden food, end to end (MS-04, ADR-0069): the whole game, headless. */
const FPS = 60;
const MINUTE = 60 * FPS;
const SLOW_MS = 120_000;
const { nearMm } = LABOR_BALANCE.scout;
/** The whole ground over the old patch's (M7-02): the sight's share counts the whole forest. */
const AREA = (FOREST.sizeMm / FOREST.forest.patchMm) ** 2;

function boot(scouts: number, seed = 7) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed, phase: 'established', debug: true, workers: 40, difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  frames.frames(2 * FPS);
  game.port.send({ type: 'AssignWorkers', kind: 'scout', count: scouts });
  frames.frames(2);
  return { game, frames, clock };
}

/**
 * The game of `run` with four pieces more in its garden, `away` mm from the entrance on four
 * sides, as if they had just turned up.
 */
function lay({ game, clock }: ReturnType<typeof boot>, ...rings: readonly [number, number][]) {
  const save = saveOf(game);
  const { x, z } = game.world.ground.blueprint.entrance;
  const now = save.time.worldMs;
  const items = [...(save.world.food?.items ?? [])];
  for (const [firstId, away] of rings) {
    for (let k = 0; k < 4; k++) {
      const turn = 0.5 + (k * Math.PI) / 2;
      items.push({
        ...{ id: firstId + k, kind: 'biscuit', scale: 1, yaw: 0, spoiled: false, takenMg: 0 },
        ...{ x: x + Math.cos(turn) * away, z: z + Math.sin(turn) * away },
        ...{ appearedAt: now, freshUntil: now + 1e9, goneAt: now + 1e9 },
        ...{ sugarMg: 20, proteinMg: 2, waterMg: 0 },
      });
    }
  }
  const food = { lastSlot: save.world.food?.lastSlot ?? null, items };
  return resumeAt({ ...save, world: { ...save.world, food } }, clock);
}

const FAR_ID = 9e6;
const NEAR_ID = 8e6;
const near = (id: number) => id >= NEAR_ID && id < FAR_ID;
const far = (id: number) => id >= FAR_ID;
const seen = (game: GameContainer) =>
  (game.port.query({ type: 'Food' })?.items ?? []).map(({ id }) => id);
const saveOf = (game: GameContainer): SaveGame => (game.port as LocalSimulationPort).save();

describe('scouting (MS-04)', () => {
  it(
    'without scouts only the food near the nest turns up, with them the far too',
    () => {
      const settled = boot(0);
      // A scout may have set off before the count was set: it comes home first.
      settled.frames.frames(10 * MINUTE);
      const { game, frames } = lay(settled, [NEAR_ID, 60], [FAR_ID, 1.7 * nearMm]);
      frames.frames(25 * MINUTE);
      expect(seen(game).filter(near).length).toBeGreaterThan(0);
      expect(seen(game).filter(far)).toEqual([]);
      expect(game.port.query({ type: 'Labor' })?.scouts).toBe(0);
      const total = game.port.query({ type: 'Food' })?.total ?? 0;
      expect(total).toBeGreaterThan(seen(game).length);
      game.port.send({ type: 'AssignWorkers', kind: 'scout', count: 6 });
      frames.frames(25 * MINUTE);
      expect(seen(game).filter(far).length).toBeGreaterThanOrEqual(2);
    },
    SLOW_MS,
  );

  it(
    'shows a piece as a scout sees it, before the news is home',
    () => {
      const { game, frames } = lay(boot(6), [FAR_ID, 1.4 * nearMm]);
      const told: number[] = [];
      game.port.on('FoodFound', (event) => told.push(event.id));
      let first: number | undefined;
      for (let s = 0; s < 30 * 60 && first === undefined; s++) {
        frames.frames(FPS);
        first = seen(game).find(far);
      }
      expect(first).toBeDefined();
      expect(told).not.toContain(first);
      for (let s = 0; s < 10 * 60 && !told.includes(first ?? -1); s++) frames.frames(FPS);
      expect(told).toContain(first);
    },
    SLOW_MS,
  );

  it(
    'shows an insect only while an ant has met it lately',
    () => {
      const { game, frames } = boot(0);
      game.port.send({ type: 'DebugSetWeather', kind: 'rain' });
      frames.frames(5 * MINUTE);
      game.port.send({ type: 'DebugCallPrey', kind: 'beetle' });
      frames.frames(2);
      const id = saveOf(game)
        .world.prey?.items.filter(({ kind }) => kind === 'beetle')
        .at(-1)?.id;
      if (id === undefined) throw new Error('a beetle came');
      const card = () => game.port.query({ type: 'Prey', id });
      const drawn = () => {
        const { current } = game.prey.snapshots;
        for (let k = 0; k < current.antCount; k++) {
          if (current.antId[k] === id && current.antVisual[k * 4] !== 255) return true;
        }
        return false;
      };
      frames.frames(2 * FPS);
      expect([card(), drawn()]).toEqual([null, false]);
      game.port.send({ type: 'DebugSeeGarden' });
      frames.frames(FPS);
      expect(card()?.kind).toBe('beetle');
      expect(drawn()).toBe(true);
    },
    SLOW_MS,
  );

  it(
    'finds the far food in a catch-up with scouts only, and clears the ground there',
    () => {
      const away = (scouts: number) => {
        const { game, frames } = lay(boot(scouts), [FAR_ID, 1.5 * nearMm]);
        frames.frames(5);
        game.debug?.away.controller.jump(60);
        for (let k = 0; k < 200; k++) frames.frame();
        const clear = game.port.query({ type: 'Sight' })?.clear ?? [];
        const ground = [...clear].reduce((sum, c) => sum + c, 0) / clear.length;
        return { found: seen(game).filter(far).length, ground };
      };
      const without = away(0);
      const some = away(8);
      expect(without.found).toBe(0);
      expect(some.found).toBeGreaterThan(0);
      // A fifth of the old patch's ground more.
      expect((some.ground - without.ground) * AREA).toBeGreaterThan(0.2);
    },
    SLOW_MS,
  );

  it(
    'goes on from a save with the same sights',
    () => {
      const { game, frames, clock } = lay(boot(4), [FAR_ID, 1.2 * nearMm]);
      frames.frames(8 * MINUTE);
      const save = saveOf(game);
      const second = resumeAt(save, clock);
      frames.frame(0);
      const tick = (g: GameContainer) => g.port.query({ type: 'Time' }).tick;
      for (let i = 0; i < 60; i++) {
        frames.frames(FPS);
        second.frames.frames(FPS);
        while (tick(game) < tick(second.game)) frames.frame();
        while (tick(second.game) < tick(game)) second.frames.frame();
      }
      expect(stateHash(second.game)).toBe(stateHash(game));
      expect(seen(second.game)).toEqual(seen(game));
      const squares = saveOf(second.game).world.sight?.walked.length;
      expect(squares).toBe(save.world.sight?.walked.length);
    },
    SLOW_MS,
  );

  it('knows a game from before the sight was kept as its player did: all its old patch', () => {
    const { game, clock } = lay(boot(2), [FAR_ID, 1.7 * nearMm]);
    const save = saveOf(game);
    const old = { ...save, world: { ...save.world, sight: null } };
    const { game: loaded } = resumeAt(old, clock);
    const food = loaded.port.query({ type: 'Food' });
    expect(food?.items.length).toBe(food?.total);
    // The old patch (26 forest squares a side, M7-02) is all in sight, the forest round it not.
    const clear = [...(loaded.port.query({ type: 'Sight' })?.clear ?? [])];
    expect(clear.filter((c) => c === 1)).toHaveLength(26 * 26);
    expect(clear.filter((c) => c > 0)).toHaveLength(26 * 26);
  });
});
