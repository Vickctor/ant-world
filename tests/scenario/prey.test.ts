import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import type { SaveRepository } from '@application/ports/SaveRepository';
import { PREY_BALANCE } from '@content/balance/prey';
import { SOIL_MATERIALS } from '@content/soil/soilMaterials';
import { MS_PER_HOUR } from '@domain/core/units';
import { PREY_KINDS } from '@domain/prey/PreyBalance';
import { isNearPrey } from '@domain/prey/PreyVisits';
import type { SaveGame } from '@domain/sim/SaveGame';
import { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import { REGION_PLANT } from '@domain/world/Region';
import { SaveCodec } from '@infrastructure/persistence/SaveCodec';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/** The garden's living insects, end to end (MS-08, ADR-0065): the whole game, headless. */
const FPS = 60;
const SLOW_MS = 120_000;

function boot(seed = 7) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const saves: SaveGame[] = [];
  const repository: SaveRepository = {
    load: () => Promise.resolve({ kind: 'empty' }),
    save: (game) => {
      saves.push(game);
      return Promise.resolve({ bytes: 1 });
    },
  };
  const game = new GameContainer(
    { seed, phase: 'established', debug: true, workers: 40, difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR, saves: repository },
  );
  game.start();
  frames.frame(0);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  frames.frames(2 * FPS);
  return { game, frames, clock, saves };
}

const saveOf = (game: GameContainer) => (game.port as LocalSimulationPort).save();
const preyOf = (game: GameContainer) => saveOf(game).world.prey?.items ?? [];
const worldMs = (game: GameContainer) => saveOf(game).time.worldMs;

describe('the living prey', () => {
  it('is in a new garden from the start, most of it round the nest, and walks about', () => {
    const { game, frames } = boot();
    const before = preyOf(game);
    expect(before.length).toBeGreaterThanOrEqual(1);
    expect(before.length).toBeLessThanOrEqual(12);
    expect(before.filter(({ id }) => isNearPrey(id)).length).toBeGreaterThanOrEqual(2);
    frames.frames(60 * FPS);
    const after = preyOf(game);
    const moved = after.filter((prey) => {
      const was = before.find(({ id }) => id === prey.id);
      return was && Math.hypot(...[0, 2].map((k) => (prey.pose[k] ?? 0) - (was.pose[k] ?? 0))) > 5;
    });
    expect(moved.length).toBeGreaterThan(0);
  });

  it(
    'a save with every kind on its way goes on exactly like the unbroken run',
    async () => {
      const first = boot(11);
      for (const kind of PREY_KINDS) first.game.port.send({ type: 'DebugCallPrey', kind });
      first.frames.frames(45 * FPS);
      await first.game.saves?.saveNow();
      const saved = first.saves.at(-1);
      if (!saved) throw new Error('a save expected');
      const kinds = new Set<string>(saved.world.prey?.items.map(({ kind }) => kind));
      expect([...kinds].sort()).toEqual([...PREY_KINDS].sort());
      const codec = new SaveCodec('test', new SoilMaterialTable(SOIL_MATERIALS));
      const loaded = await codec.fromFile(await codec.toFile(saved, first.clock.nowEpochMs()));
      const second = resumeAt(loaded.game, first.clock);
      first.frames.frame(0);
      for (let k = 0; k < 90; k++) {
        first.frames.frames(FPS);
        second.frames.frames(FPS);
        expect(stateHash(second.game)).toBe(stateHash(first.game));
      }
    },
    SLOW_MS,
  );

  it(
    'a ladybird larva climbs to the aphids, eats there, and they grow fewer',
    () => {
      const { game, frames } = boot();
      game.port.send({ type: 'DebugCallPrey', kind: 'larva' });
      frames.frames(2);
      const id = preyOf(game).find(({ kind, arrivesAt }) => {
        return kind === 'larva' && arrivesAt > worldMs(game) - 120_000;
      })?.id;
      if (id === undefined) throw new Error('the larva came');
      for (let minute = 0; minute < 12; minute++) {
        frames.frames(60 * FPS);
        if (game.port.query({ type: 'Prey', id })?.doing === 'eating') break;
      }
      expect(game.port.query({ type: 'Prey', id })?.doing).toBe('eating');
      const larva = preyOf(game).find((prey) => prey.id === id);
      expect(larva?.region).toBeGreaterThanOrEqual(REGION_PLANT);
    },
    SLOW_MS,
  );

  it(
    'time away brings and takes the same insects as playing would',
    () => {
      const away = boot(5);
      away.game.debug?.away.controller.jump(9 * 60);
      for (let k = 0; k < 200; k++) away.frames.frame();
      const now = worldMs(away.game);
      const prey = preyOf(away.game);
      expect(prey.length).toBeGreaterThanOrEqual(1);
      for (const { arrivesAt, leavesAt } of prey) {
        expect(arrivesAt).toBeLessThanOrEqual(now);
        expect(leavesAt).toBeGreaterThan(now);
      }
      // Everyone whose time it is, as their slots draw them: the time lived through does not
      // matter, only the garden's clock.
      const slots = prey.map(({ id }) => Math.floor(id / 16));
      const last = saveOf(away.game).world.prey?.lastSlot ?? 0;
      expect(Math.max(...slots)).toBeLessThanOrEqual(last);
      expect(last).toBeGreaterThanOrEqual(Math.floor(now / PREY_BALANCE.slotMs) - 1);
      expect(now - (prey[0]?.arrivesAt ?? 0)).toBeLessThan(3.5 * MS_PER_HOUR + 60_000);
    },
    SLOW_MS,
  );
});
