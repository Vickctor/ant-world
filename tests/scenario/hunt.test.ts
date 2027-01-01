import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import type { SaveRepository } from '@application/ports/SaveRepository';
import { SOIL_MATERIALS } from '@content/soil/soilMaterials';
import type { DomainEvent } from '@domain/core/DomainEvent';
import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import type { PreyKind } from '@domain/prey/PreyBalance';
import {
  ANT_CLIP_FIGHT,
  ANT_CLIP_STRUGGLE,
  type RenderSnapshot,
  SNAPSHOT_VISUAL_BYTES,
} from '@domain/sim/RenderSnapshot';
import type { SaveGame } from '@domain/sim/SaveGame';
import { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import { REGION_SURFACE } from '@domain/world/Region';
import { SaveCodec } from '@infrastructure/persistence/SaveCodec';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/**
 * The player's squads hunting the garden's insects, end to end (MS-09, ADR-0066): the whole
 * game, headless.
 */
const FPS = 60;
const SLOW_MS = 120_000;
type Hunted = Extract<DomainEvent, { type: 'HuntEnded' }>;

function boot({ seed = 4, difficulty = 'normal' as DifficultyId, workers = 100 } = {}) {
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
    { seed, phase: 'established', debug: true, workers, difficulty },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR, saves: repository },
  );
  game.start();
  frames.frame(0);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  frames.frames(2 * FPS);
  const events: DomainEvent[] = [];
  for (const type of ['HuntBegan', 'HuntEnded', 'SquadEnded', 'AntDeparted'] as const) {
    game.port.on(type, (event) => events.push(event));
  }
  const hunted = () => events.find((event): event is Hunted => event.type === 'HuntEnded');
  return { game, frames, clock, saves, events, hunted };
}
type Game = ReturnType<typeof boot>;

const saveOf = (game: GameContainer) => (game.port as LocalSimulationPort).save();
const preyOf = (game: GameContainer) => saveOf(game).world.prey?.items ?? [];
const squadOf = (game: GameContainer) => game.port.query({ type: 'Squads' })?.squads[0];
const workersOf = (game: GameContainer) =>
  (game.port.query({ type: 'Colony' })?.ants ?? []).filter(({ caste }) => caste === 'worker')
    .length;

/** Calls an insect of `kind` in, lets it walk for `seconds`, and gives its id. */
function call({ game, frames }: Game, kind: PreyKind, seconds = 40): number {
  const before = new Set(preyOf(game).map(({ id }) => id));
  game.port.send({ type: 'DebugCallPrey', kind });
  frames.frames(2);
  const id = preyOf(game).find((prey) => prey.kind === kind && !before.has(prey.id))?.id;
  if (id === undefined) throw new Error('the insect came');
  frames.frames(seconds * FPS);
  return id;
}

function hunt({ game }: Game, preyId: number, count: number): void {
  game.port.send({ type: 'FormSquad', x: 0, z: 0, foodId: null, preyId, count });
}

/** Whether anyone drawn plays clip `code`. */
function shows({ antCount, antVisual }: RenderSnapshot, code: number): boolean {
  for (let i = 0; i < antCount; i++) {
    const v = i * SNAPSHOT_VISUAL_BYTES;
    if (antVisual[v] === REGION_SURFACE && antVisual[v + 2] === code) return true;
  }
  return false;
}

/** Plays on until `done`, at most `seconds`; whether it came to that. */
function until({ frames }: Game, done: () => boolean, seconds = 300): boolean {
  for (let k = 0; k < seconds * 4; k++) {
    if (done()) return true;
    frames.frames(FPS / 4);
  }
  return done();
}

describe('hunting', () => {
  it(
    'a big squad gathers, kills a caterpillar, carries it home and is no more',
    () => {
      const run = boot();
      const { game, frames, events, hunted } = run;
      const protein = () => saveOf(game).world.colony?.stores?.protein ?? 0;
      const id = call(run, 'caterpillar');
      hunt(run, id, 14);
      frames.frames(2);
      expect(squadOf(game)).toMatchObject({ prey: 'caterpillar', food: null, attacking: false });
      expect(until(run, () => squadOf(game)?.attacking === true)).toBe(true);
      expect(until(run, () => game.port.query({ type: 'Prey', id })?.doing === 'struggling')).toBe(
        true,
      );
      // It struggles in the picture and the ants tug at it (M8-26).
      expect(until(run, () => shows(game.prey.snapshots.current, ANT_CLIP_STRUGGLE), 10)).toBe(
        true,
      );
      expect(shows(game.snapshots.current, ANT_CLIP_FIGHT)).toBe(true);
      const before = protein();
      expect(until(run, () => hunted() !== undefined)).toBe(true);
      expect(hunted()).toMatchObject({ slot: 1, prey: 'caterpillar', outcome: 'killed' });
      expect(game.port.query({ type: 'Prey', id })).toBeNull();
      expect(squadOf(game)).toMatchObject({ food: 'preyCaterpillar', prey: null });
      expect(until(run, () => events.some(({ type }) => type === 'SquadEnded'))).toBe(true);
      expect(events.at(-1)).toMatchObject({ type: 'SquadEnded', reason: 'done' });
      // Far more than a dead fly's 0.4 mg, though the colony ate of it meanwhile; from deep in
      // the forest (M7-02) the last loads may still be on the way.
      expect(until(run, () => protein() - before > 0.5, 600)).toBe(true);
      const lines = saveOf(game).chronicle.entries.filter(({ kind }) => kind === 'hunt');
      expect(lines.map(({ param }) => param)).toEqual(['caterpillar']);
    },
    SLOW_MS,
  );

  it(
    'a few ants lose some of them to a beetle and let it go, and stay together',
    () => {
      let lost = 0;
      for (const seed of [3, 10, 17, 24, 31, 38]) {
        const run = boot({ seed });
        const { game, hunted, events } = run;
        const before = workersOf(game);
        hunt(run, call(run, 'beetle'), 5);
        expect(until(run, () => hunted() !== undefined)).toBe(true);
        expect(hunted()?.outcome).not.toBe('killed');
        lost += hunted()?.lost ?? 0;
        const died = events.filter((e) => e.type === 'AntDeparted' && e.cause === 'fight').length;
        expect(died).toBe(hunted()?.lost);
        expect(workersOf(game)).toBe(before - died);
        run.frames.frames(2);
        expect(squadOf(game)).toMatchObject({ prey: null, food: null, attacking: false });
        expect(squadOf(game)?.members).toHaveLength(5 - died);
      }
      expect(lost).toBeGreaterThanOrEqual(4);
    },
    SLOW_MS,
  );

  it(
    'in the kid mode nobody dies: a hurt ant goes home, rests, and is free again',
    () => {
      for (const seed of [3, 10, 17]) {
        const run = boot({ seed, difficulty: 'kid' });
        const { game, frames, events, hunted } = run;
        const before = workersOf(game);
        const free = game.port.query({ type: 'Squads' })?.free ?? 0;
        hunt(run, call(run, 'beetle'), 6);
        expect(until(run, () => hunted() !== undefined)).toBe(true);
        const lost = hunted()?.lost ?? 0;
        expect(game.port.query({ type: 'Squads' })).toMatchObject({
          resting: lost,
          free: free - 6,
        });
        expect(workersOf(game)).toBe(before);
        expect(events.some(({ type }) => type === 'AntDeparted')).toBe(false);
        if (lost === 0) continue;
        game.debug?.away.controller.jump(3 * 60);
        for (let k = 0; k < 200; k++) frames.frame();
        expect(game.port.query({ type: 'Squads' })?.resting).toBe(0);
        return;
      }
      throw new Error('somebody was hurt');
    },
    SLOW_MS,
  );

  it(
    'a few ants drive a ladybird larva down from the aphids',
    () => {
      const run = boot();
      const { game, hunted } = run;
      const id = call(run, 'larva', 0);
      const eats = () => game.port.query({ type: 'Prey', id })?.doing === 'eating';
      expect(until(run, eats, 720)).toBe(true);
      hunt(run, id, 4);
      expect(until(run, () => hunted() !== undefined)).toBe(true);
      expect(hunted()).toMatchObject({ prey: 'larva' });
      expect(['drivenOff', 'gaveUp']).toContain(hunted()?.outcome);
      run.frames.frames(5 * FPS);
      expect(eats()).toBe(false);
    },
    SLOW_MS,
  );

  it(
    'is given up for another order, and never goes on while the player is away',
    () => {
      const run = boot();
      const { game, frames, hunted } = run;
      const id = call(run, 'nymph');
      hunt(run, id, 12);
      expect(until(run, () => squadOf(game)?.attacking === true)).toBe(true);
      game.port.send({ type: 'SendSquad', slot: 1, x: -60, z: -60, foodId: null });
      frames.frames(2 * FPS);
      expect(squadOf(game)).toMatchObject({ prey: null, attacking: false });
      expect(game.port.query({ type: 'Prey', id })?.doing).not.toBe('struggling');

      game.port.send({ type: 'SendSquad', slot: 1, x: 0, z: 0, foodId: null, preyId: id });
      frames.frames(FPS);
      const before = workersOf(game);
      game.debug?.away.controller.jump(30);
      for (let k = 0; k < 120; k++) frames.frame();
      expect(hunted()).toBeUndefined();
      expect(squadOf(game)).toMatchObject({ prey: null });
      expect(workersOf(game)).toBeGreaterThanOrEqual(before - 1);
    },
    SLOW_MS,
  );

  it(
    'saved in the middle of the fight goes on exactly like the unbroken run',
    async () => {
      const first = boot({ seed: 11 });
      hunt(first, call(first, 'beetle'), 9);
      const fighting = () =>
        saveOf(first.game).world.labor?.ants.some(({ step }) => step === 'fight') ?? false;
      expect(until(first, fighting)).toBe(true);
      await first.game.saves?.saveNow();
      const saved = first.saves.at(-1);
      if (!saved) throw new Error('a save expected');
      const codec = new SaveCodec('test', new SoilMaterialTable(SOIL_MATERIALS));
      const loaded = await codec.fromFile(await codec.toFile(saved, first.clock.nowEpochMs()));
      const second = resumeAt(loaded.game, first.clock);
      first.frames.frame(0);
      // The beetle runs far, and the ants are slow on the rotting log's mould (M7-07).
      for (let k = 0; k < 200; k++) {
        first.frames.frames(FPS);
        second.frames.frames(FPS);
        expect(stateHash(second.game)).toBe(stateHash(first.game));
      }
      expect(first.hunted()).toBeDefined();
    },
    SLOW_MS,
  );

  it('turns down an insect that is not there', () => {
    const run = boot();
    const rejected: string[] = [];
    run.game.port.on('CommandRejected', ({ reason }) => rejected.push(reason));
    hunt(run, 12345, 5);
    run.frames.frames(2);
    expect(rejected).toEqual(['not-found']);
  });
});
