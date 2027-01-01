import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import type { SaveRepository } from '@application/ports/SaveRepository';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { type Command, REJECTION_CODES } from '@domain/sim/Command';
import type { SaveGame } from '@domain/sim/SaveGame';
import { REGION_NEST, REGION_SURFACE } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/** The guard posts, end to end (MS-10, ADR-0071): the whole game, headless. */
const SLOW_MS = 240_000;
const TOLD = ['GuardsWarned', 'GuardsFought', 'SpiderStruck', 'SpiderLeft', 'SquadEnded'] as const;

function boot(seed = 2, workers = 100) {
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
    { seed, phase: 'established', debug: true, workers, difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR, saves: repository },
  );
  game.start();
  frames.frame(0);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  frames.frames(60);
  const events: DomainEvent[] = [];
  for (const type of TOLD) game.port.on(type, (event) => events.push(event));
  return { game, frames, clock, saves, events };
}
type Game = ReturnType<typeof boot>;

const saveOf = (game: GameContainer) => (game.port as LocalSimulationPort).save();
const postsOf = (game: GameContainer) => saveOf(game).directives?.guard.posts ?? [];
const guardsOf = (game: GameContainer) => postsOf(game).map(({ watch }) => watch.ants.length);

function play({ frames }: Game, seconds: number): void {
  for (let k = 0; k < seconds * 10; k++) frames.frame(100);
}

function order(run: Game, ...commands: Command[]): void {
  for (const command of commands) run.game.port.send(command);
  run.frames.frames(120);
}
const guard = (count: number): Command => ({ type: 'AssignWorkers', kind: 'guard', count });
const post = (x: number, z: number): Command => ({ type: 'PlacePost', x, z });

describe('the guard posts', () => {
  it(
    'keeps the entrance, then shares the guards among the posts marked, day and night',
    () => {
      const run = boot();
      const { game } = run;
      order(run, guard(9));
      expect(postsOf(game)).toMatchObject([{ slot: 0 }]);
      expect(guardsOf(game)).toEqual([9]);
      order(run, post(80, 40), post(-70, 60));
      expect(postsOf(game).map(({ slot }) => slot)).toEqual([1, 2]);
      expect(guardsOf(game).sort()).toEqual([4, 5]);
      play(run, 120);
      const { ants } = saveOf(game).world.labor ?? { ants: [] };
      const out = postsOf(game).flatMap(({ watch }) => watch.ants);
      const there = ants.filter(({ id }) => out.includes(id));
      expect(there.filter(({ region }) => region === REGION_SURFACE).length).toBeGreaterThan(6);
      expect(there.every(({ task }) => task === 'guard' || task === 'nest')).toBe(true);
      order(run, guard(4), { type: 'RemovePost', slot: 1 });
      expect(postsOf(game)).toMatchObject([{ slot: 2 }]);
      expect(guardsOf(game)).toEqual([4]);
      order(run, guard(0), { type: 'RemovePost', slot: 2 });
      expect(postsOf(game)).toEqual([]);
    },
    SLOW_MS,
  );

  it(
    'goes home in rain and comes out after',
    () => {
      const run = boot();
      const { game } = run;
      order(run, guard(8), post(80, 40));
      play(run, 60);
      const out = () => {
        const { ants } = saveOf(game).world.labor ?? { ants: [] };
        const named = postsOf(game).flatMap(({ watch }) => watch.ants);
        return ants.filter(({ id, region }) => named.includes(id) && region !== REGION_NEST).length;
      };
      expect(out()).toBe(8);
      order(run, { type: 'DebugSetWeather', kind: 'rain' });
      play(run, 120);
      expect(out()).toBe(0);
      order(run, { type: 'DebugSetWeather', kind: 'clear' });
      play(run, 120);
      expect(out()).toBe(8);
    },
    SLOW_MS,
  );

  it(
    'lets the player call guards into a squad, and has them back when it is disbanded',
    () => {
      const run = boot();
      const { game } = run;
      order(run, guard(6), post(80, 40));
      play(run, 30);
      const mine = postsOf(game)[0]?.watch.ants ?? [];
      order(run, { type: 'FormSquad', x: 40, z: 40, foodId: null, count: 4 });
      const squad = saveOf(game).directives?.squads[0];
      expect(squad?.ants.every((ant) => mine.includes(ant))).toBe(true);
      expect(guardsOf(game)).toEqual([2]);
      expect(saveOf(game).directives?.guard.called).toHaveLength(4);
      // Their places are kept: nobody else is sent to the post.
      play(run, 5);
      expect(guardsOf(game)).toEqual([2]);
      order(run, { type: 'DisbandSquad', slot: 1 });
      expect([...(postsOf(game)[0]?.watch.ants ?? [])].sort()).toEqual([...mine].sort());
      expect(saveOf(game).directives?.guard.called).toEqual([]);
    },
    SLOW_MS,
  );

  it(
    'a strong post drives the spider off; a weak one sends word home once',
    () => {
      let driven = 0;
      let warned = 0;
      for (const seed of [2, 9, 16, 23]) {
        for (const count of [10, 4]) {
          const run = boot(seed);
          const { game, events } = run;
          game.port.send({ type: 'DebugCallPrey', kind: 'spider' });
          run.frames.frames(2);
          const at = game.port.query({ type: 'Alarm' })?.spider;
          expect(at).toBeTruthy();
          // A post on the spider's way.
          order(run, guard(count), post(0, 60));
          play(run, 30 * 60);
          const fought = events.filter(({ type }) => type === 'GuardsFought');
          const words = events.filter(({ type }) => type === 'GuardsWarned');
          if (count === 10) {
            driven += fought.filter((e) => 'outcome' in e && e.outcome === 'drivenOff').length;
          } else {
            expect(fought).toEqual([]);
            expect(words.length).toBeLessThanOrEqual(1);
            warned += words.length;
          }
        }
      }
      expect(driven).toBeGreaterThanOrEqual(2);
      expect(warned).toBeGreaterThanOrEqual(2);
    },
    SLOW_MS,
  );

  it('refuses a post outside, one too many, and one that is not there', () => {
    const run = boot(2, 30);
    const refused: string[] = [];
    run.game.port.on('CommandRejected', ({ reason }) => refused.push(reason));
    order(run, post(11_000, 0), { type: 'RemovePost', slot: 0 });
    order(run, post(40, 40), post(50, 40), post(60, 40), post(70, 40));
    expect(refused).toEqual(['outside-garden', 'not-found', 'too-many']);
    expect(REJECTION_CODES).toContain('too-many');
  });

  it(
    'a saved guard goes on as the unbroken one',
    () => {
      const run = boot(3);
      order(run, guard(9), post(80, 40), post(-70, 60));
      order(run, { type: 'FormSquad', x: 40, z: 40, foodId: null, count: 2 });
      play(run, 20);
      const save = saveOf(run.game);
      expect(save.directives?.guard.called).toHaveLength(2);
      const second = resumeAt(save, run.clock);
      run.frames.frames(600);
      second.frames.frames(600);
      expect(stateHash(second.game)).toBe(stateHash(run.game));
    },
    SLOW_MS,
  );

  it(
    'keeps the colony safe from the spider while the player is away, if strong',
    () => {
      const eaten = (count: number) => {
        let n = 0;
        for (const seed of [1, 2, 3]) {
          const run = boot(seed);
          const { game, frames } = run;
          order(run, guard(count), post(40, 60));
          game.port.send({ type: 'DebugCallPrey', kind: 'spider' });
          frames.frames(2);
          game.debug?.away.controller.jump(3 * 60);
          for (let k = 0; k < 400; k++) frames.frame();
          n += saveOf(game).chronicle.lastAbsence?.departed.spider ?? 0;
          expect(guardsOf(game)).toEqual([count]);
        }
        return n;
      };
      expect(eaten(12)).toBe(0);
      expect(eaten(3)).toBeGreaterThan(0);
    },
    SLOW_MS,
  );
});
