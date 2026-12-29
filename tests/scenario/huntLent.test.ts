import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import type { SaveRepository } from '@application/ports/SaveRepository';
import { SOIL_MATERIALS } from '@content/soil/soilMaterials';
import type { DomainEvent } from '@domain/core/DomainEvent';
import type { SaveGame } from '@domain/sim/SaveGame';
import { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import { SaveCodec } from '@infrastructure/persistence/SaveCodec';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/**
 * A hunt with too few free ants (M8-15, ADR-0159): outside workers go along, the split keeps its
 * numbers, and they go back to their work after it. The whole game, headless.
 */
const FPS = 60;
const SLOW_MS = 120_000;

/** A colony of 60 with `free` ants left free; the others the player put to gathering. */
function boot(free: number) {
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
    { seed: 7, phase: 'established', debug: true, workers: 60, difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR, saves: repository },
  );
  game.start();
  frames.frame(0);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  frames.frames(2 * FPS);
  const crew = () => game.port.query({ type: 'Directives' })?.shares;
  const { forage = 0, reserve = 0 } = crew() ?? {};
  game.port.send({ type: 'AssignWorkers', kind: 'forage', count: forage + reserve - free });
  frames.frames(2);
  const events: DomainEvent[] = [];
  for (const type of ['HuntEnded', 'SquadEnded', 'CommandRejected'] as const) {
    game.port.on(type, (event) => events.push(event));
  }
  const squads = () => game.port.query({ type: 'Squads' });
  return { game, frames, clock, saves, events, crew, squads };
}
type Game = ReturnType<typeof boot>;

const saveOf = (game: GameContainer) => (game.port as LocalSimulationPort).save();

function call({ game, frames }: Game): number {
  const items = () => saveOf(game).world.prey?.items ?? [];
  const before = new Set(items().map(({ id }) => id));
  game.port.send({ type: 'DebugCallPrey', kind: 'caterpillar' });
  frames.frames(2);
  const id = items().find((prey) => prey.kind === 'caterpillar' && !before.has(prey.id))?.id;
  if (id === undefined) throw new Error('the insect came');
  return id;
}

function hunt(run: Game, count: number): void {
  const preyId = call(run);
  run.game.port.send({ type: 'FormSquad', x: 0, z: 0, foodId: null, preyId, count });
  run.frames.frames(2);
}

/** Sends the squad to a bare place by the nest: its hunt is over. */
function callBack({ game, frames }: Game): void {
  const { x, z } = game.world.ground.blueprint.entrance;
  game.port.send({ type: 'SendSquad', slot: 1, x: x - 40, z: z - 40, foodId: null });
  frames.frames(2);
}

const members = ({ squads }: Game) => squads()?.squads[0]?.members ?? [];

describe('a hunt with few free ants', () => {
  it(
    'borrows outside workers, no nurses, and at most half of those outside',
    () => {
      const run = boot(2);
      const { game, squads, crew } = run;
      const split = crew();
      const { forage = 0, tend = 0, clean = 0, dig = 0, scout = 0 } = split ?? {};
      const half = Math.floor((forage + tend + clean + dig + scout) / 2);
      expect(squads()).toMatchObject({ free: 2, lendable: half });
      const { agents } = game.work.labor;
      const nursing = new Set<number>();
      const young = [...agents.ids.slice(0, agents.count)]
        .filter((_, i) => agents.caste(i) === 'worker')
        .sort((a, b) => born(run, b) - born(run, a));
      for (const id of young.slice(0, split?.nurse ?? 0)) nursing.add(id);

      hunt(run, 500);
      expect(members(run)).toHaveLength(2 + half);
      expect(members(run).filter((id) => nursing.has(id))).toEqual([]);
      expect(squads()).toMatchObject({ free: 0, lendable: 0 });
      expect(crew()).toEqual(split);
    },
    SLOW_MS,
  );

  it(
    'only a hunt does: a squad for a place still takes the free ones alone',
    () => {
      const run = boot(0);
      run.game.port.send({ type: 'FormSquad', x: 0, z: 0, foodId: null, count: 5 });
      run.frames.frames(2);
      expect(run.events).toMatchObject([{ type: 'CommandRejected', reason: 'no-free-ants' }]);
    },
    SLOW_MS,
  );

  it(
    'brings a caterpillar down that the free ones could not',
    () => {
      const run = boot(2);
      hunt(run, 14);
      expect(members(run)).toHaveLength(14);
      for (let k = 0; k < 400 && !run.events.some((e) => e.type === 'HuntEnded'); k++) {
        run.frames.frames(FPS);
      }
      expect(run.events[0]).toMatchObject({ type: 'HuntEnded', outcome: 'killed' });
    },
    SLOW_MS,
  );

  it(
    'gives them back two minutes after the hunt, and keeps the free ones',
    () => {
      const run = boot(3);
      hunt(run, 9);
      callBack(run);
      run.frames.frames(100 * FPS);
      expect(members(run)).toHaveLength(9);
      run.frames.frames(25 * FPS);
      expect(members(run)).toHaveLength(3);
      expect(run.squads()?.squads[0]).toMatchObject({ lost: 0 });
      expect(run.events).toEqual([]);
    },
    SLOW_MS,
  );

  it(
    'ends a squad all borrowed, and says why',
    () => {
      const run = boot(0);
      hunt(run, 6);
      callBack(run);
      run.frames.frames(125 * FPS);
      expect(run.squads()?.squads).toEqual([]);
      expect(run.events).toMatchObject([{ type: 'SquadEnded', slot: 1, reason: 'backToWork' }]);
    },
    SLOW_MS,
  );

  it(
    'lets nobody stand idle while the player is away',
    () => {
      const run = boot(0);
      hunt(run, 8);
      run.game.debug?.away.controller.jump(60);
      for (let k = 0; k < 200; k++) run.frames.frame();
      expect(run.squads()?.squads).toEqual([]);
    },
    SLOW_MS,
  );

  it(
    'saved while they wait goes on exactly like the unbroken run',
    async () => {
      const run = boot(3);
      hunt(run, 9);
      callBack(run);
      run.frames.frames(60 * FPS);
      await run.game.saves?.saveNow();
      const saved = run.saves.at(-1);
      if (!saved) throw new Error('a save expected');
      const codec = new SaveCodec('test', new SoilMaterialTable(SOIL_MATERIALS));
      const loaded = await codec.fromFile(await codec.toFile(saved, run.clock.nowEpochMs()));
      const second = resumeAt(loaded.game, run.clock);
      run.frames.frame(0);
      for (let k = 0; k < 90; k++) {
        run.frames.frames(FPS);
        second.frames.frames(FPS);
        expect(stateHash(second.game)).toBe(stateHash(run.game));
      }
      expect(members(run)).toHaveLength(3);
    },
    SLOW_MS,
  );
});

function born({ game }: Game, id: number): number {
  const { agents } = game.work.labor;
  return agents.bornAt[agents.indexOf(id)] ?? 0;
}
