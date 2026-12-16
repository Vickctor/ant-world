import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import type { SaveRepository } from '@application/ports/SaveRepository';
import { SPIDER_BALANCE } from '@content/balance/spider';
import { SOIL_MATERIALS } from '@content/soil/soilMaterials';
import type { DomainEvent } from '@domain/core/DomainEvent';
import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import type { SaveGame } from '@domain/sim/SaveGame';
import { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import { FixedOffsetCalendar } from '@domain/time/Calendar';
import { REGION_NEST, REGION_SURFACE } from '@domain/world/Region';
import { SaveCodec } from '@infrastructure/persistence/SaveCodec';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/** The wandering wolf spider and the alarm, end to end (MS-11, ADR-0067): the game, headless. */
const FPS = 60;
const SLOW_MS = 180_000;
const DAY_MS = 86_400_000;
const TOLD = ['SpiderCame', 'SpiderStruck', 'SpiderLeft', 'AntDeparted', 'AlarmOver'] as const;

interface BootOptions {
  readonly seed?: number;
  readonly difficulty?: DifficultyId;
  readonly workers?: number;
  readonly calendar?: FixedOffsetCalendar | typeof DAYTIME_CALENDAR;
}

function boot(options: BootOptions = {}) {
  const { seed = 2, difficulty = 'normal', workers = 100, calendar = DAYTIME_CALENDAR } = options;
  const clock = new FakeClock();
  clock.wall = Math.floor(clock.wall / DAY_MS) * DAY_MS + 6 * 3_600_000;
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
    { wallClock: clock, frames, calendar, saves: repository },
  );
  game.start();
  frames.frame(0);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  frames.frames(2 * FPS);
  const events: DomainEvent[] = [];
  for (const type of TOLD) game.port.on(type, (event) => events.push(event));
  const count = (type: DomainEvent['type']) => events.filter((e) => e.type === type).length;
  return { game, frames, clock, saves, events, count };
}
type Game = ReturnType<typeof boot>;

const saveOf = (game: GameContainer) => (game.port as LocalSimulationPort).save();
const spiderOf = (game: GameContainer) => game.port.query({ type: 'Alarm' })?.spider ?? null;
const workersOf = (game: GameContainer) =>
  (game.port.query({ type: 'Colony' })?.ants ?? []).filter(({ caste }) => caste === 'worker')
    .length;
const outside = (game: GameContainer) =>
  saveOf(game).world.labor?.ants.filter(({ region }) => region === REGION_SURFACE).length ?? 0;

function call({ game, frames }: Game): number {
  game.port.send({ type: 'DebugCallPrey', kind: 'spider' });
  frames.frames(2);
  const id = spiderOf(game)?.id;
  if (id === undefined) throw new Error('the spider came');
  return id;
}

/** Plays on in ten steps a second until `done`, at most `minutes`; whether it came to that. */
function until({ frames }: Game, done: () => boolean, minutes = 20): boolean {
  for (let k = 0; k < minutes * 600; k++) {
    if (done()) return true;
    frames.frame(100);
  }
  return done();
}

describe('the wandering spider', () => {
  it(
    'catches lone ants one by one, eats each, and leaves nothing of them',
    () => {
      const run = boot();
      const { game, count, events } = run;
      const before = workersOf(game);
      call(run);
      expect(until(run, () => count('SpiderStruck') === 1)).toBe(true);
      // It looked round for a while first: the player's time to act.
      expect(workersOf(game)).toBe(before - 1);
      const gone = events.find((e) => e.type === 'AntDeparted');
      expect(gone).toMatchObject({ cause: 'spider' });
      expect(saveOf(game).world.colony?.corpses).toEqual([]);
      const doing = () => game.port.query({ type: 'Prey', id: spiderOf(game)?.id ?? 0 })?.doing;
      run.frames.frames(2 * FPS);
      expect(doing()).toBe('feeding');
      expect(until(run, () => count('SpiderLeft') === 1, 130)).toBe(true);
      const caught = count('SpiderStruck');
      expect(caught).toBeLessThanOrEqual(SPIDER_BALANCE.appetite[1]);
      expect(events.at(-1)).toMatchObject({ type: 'SpiderLeft', caught, driven: false });
    },
    SLOW_MS,
  );

  it(
    'only frightens them home in the kid mode',
    () => {
      const run = boot({ difficulty: 'kid' });
      const { game, count, events } = run;
      const before = workersOf(game);
      call(run);
      expect(until(run, () => count('SpiderStruck') === 1)).toBe(true);
      expect(events.at(-1)).toMatchObject({ type: 'SpiderStruck', killed: false });
      expect(workersOf(game)).toBe(before);
      const struck = events.find((e) => e.type === 'SpiderStruck');
      const antId = struck?.type === 'SpiderStruck' ? struck.antId : 0;
      const home = () =>
        saveOf(game).world.labor?.ants.find(({ id }) => id === antId)?.region === REGION_NEST;
      expect(until(run, home, 5)).toBe(true);
      expect(game.port.query({ type: 'Squads' })?.resting).toBe(1);
    },
    SLOW_MS,
  );

  it(
    'is driven off by a big squad, and keeps away for days',
    () => {
      const run = boot({ workers: 150 });
      const { game, count, events } = run;
      const before = saveOf(game).world.prey?.spiderDay ?? 0;
      const preyId = call(run);
      game.port.send({ type: 'FormSquad', x: 0, z: 0, foodId: null, preyId, count: 22 });
      expect(until(run, () => count('SpiderLeft') === 1)).toBe(true);
      expect(events.at(-1)).toMatchObject({ caught: 0, driven: true });
      const { drivenOff } = SPIDER_BALANCE.peaceDays;
      expect(saveOf(game).world.prey?.spiderDay).toBe(before + drivenOff);
    },
    SLOW_MS,
  );

  it(
    'comes once a day by itself, from the second day on',
    () => {
      const run = boot({ calendar: new FixedOffsetCalendar() });
      const { game, frames } = run;
      const day = () => saveOf(game).world.prey?.spiderDay ?? 0;
      const first = day();
      for (let hours = 0; hours < 90; hours += 6) {
        game.debug?.away.controller.jump(6 * 60);
        for (let k = 0; k < 400; k++) frames.frame();
      }
      expect(day()).toBe(first + 3);
      const told = saveOf(game).chronicle.entries.filter(({ kind }) => kind === 'spider');
      expect(told.length).toBeGreaterThanOrEqual(2);
    },
    SLOW_MS,
  );

  it(
    'takes an ant at most while the player is away, and never the queen',
    () => {
      let lost = 0;
      for (const seed of [1, 2, 3]) {
        const run = boot({ seed });
        const { game, frames } = run;
        call(run);
        game.debug?.away.controller.jump(3 * 60);
        for (let k = 0; k < 400; k++) frames.frame();
        expect(spiderOf(game)).toBeNull();
        const eaten = saveOf(game).chronicle.lastAbsence?.departed.spider ?? 0;
        expect(eaten).toBeLessThanOrEqual(SPIDER_BALANCE.awayAppetite);
        expect(saveOf(game).world.colony?.ants.some(({ caste }) => caste === 'queen')).toBe(true);
        lost += eaten;
      }
      expect(lost).toBeGreaterThan(0);
    },
    SLOW_MS,
  );

  it(
    'saved in the middle of its hunt goes on exactly like the unbroken run',
    async () => {
      const first = boot();
      call(first);
      first.game.port.send({ type: 'SetAlarm', on: true });
      first.frames.frames(5 * FPS);
      first.game.port.send({ type: 'SetAlarm', on: false });
      expect(until(first, () => first.count('SpiderStruck') === 1)).toBe(true);
      first.game.port.send({ type: 'SetAlarm', on: true });
      first.frames.frames(FPS);
      await first.game.saves?.saveNow();
      const saved = first.saves.at(-1);
      if (!saved) throw new Error('a save expected');
      const codec = new SaveCodec('test', new SoilMaterialTable(SOIL_MATERIALS));
      const loaded = await codec.fromFile(await codec.toFile(saved, first.clock.nowEpochMs()));
      const second = resumeAt(loaded.game, first.clock);
      first.frames.frame(0);
      for (let k = 0; k < 60; k++) {
        first.frames.frames(FPS);
        second.frames.frames(FPS);
        expect(stateHash(second.game)).toBe(stateHash(first.game));
      }
    },
    SLOW_MS,
  );
});

describe('the alarm', () => {
  it(
    'calls everyone home, the squads too, and the spider catches nobody',
    () => {
      const run = boot({ workers: 150 });
      const { game, count } = run;
      game.port.send({ type: 'FormSquad', x: -50, z: 40, foodId: null, count: 12 });
      run.frames.frames(60 * FPS);
      expect(outside(game)).toBeGreaterThan(12);
      call(run);
      game.port.send({ type: 'SetAlarm', on: true });
      expect(until(run, () => outside(game) === 0, 5)).toBe(true);
      expect(game.port.query({ type: 'Squads' })?.squads[0]?.rest).toBe('alarm');
      until(run, () => false, 15);
      expect(outside(game)).toBe(0);
      expect(count('SpiderStruck')).toBe(0);
      game.port.send({ type: 'SetAlarm', on: false });
      expect(until(run, () => outside(game) > 12, 5)).toBe(true);
    },
    SLOW_MS,
  );

  it(
    'runs out after an hour by itself, live and away',
    () => {
      for (const away of [false, true]) {
        const run = boot();
        const { game, frames, count } = run;
        game.port.send({ type: 'SetAlarm', on: true });
        frames.frames(2);
        expect(game.port.query({ type: 'Alarm' })?.leftMs).toBeGreaterThan(59 * 60_000);
        if (away) {
          game.debug?.away.controller.jump(90);
          for (let k = 0; k < 300; k++) frames.frame();
        } else expect(until(run, () => count('AlarmOver') === 1, 61)).toBe(true);
        expect(game.port.query({ type: 'Alarm' })?.leftMs).toBeNull();
      }
    },
    SLOW_MS,
  );

  it('turns down what changes nothing', () => {
    const { game, frames } = boot();
    const rejected: string[] = [];
    game.port.on('CommandRejected', ({ reason }) => rejected.push(reason));
    game.port.send({ type: 'SetAlarm', on: false });
    frames.frames(2);
    expect(rejected).toEqual(['no-change']);
  });
});
