import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import type { SaveRepository } from '@application/ports/SaveRepository';
import type { DomainEvent } from '@domain/core/DomainEvent';
import { TASK_TEND, TASK_TRAIL } from '@domain/labor/AntAgents';
import type { SaveGame } from '@domain/sim/SaveGame';
import { REGION_SURFACE } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/** The player's pheromone trails, end to end (MS-06, ADR-0070): the whole game, headless. */
const FPS = 60;
const MINUTE = 60 * FPS;
/** Only a guard against hanging: a slow CI runner needs over two minutes for the longest. */
const SLOW_MS = 300_000;
type Ended = Extract<DomainEvent, { type: 'TrailEnded' }>;

/** To the first dandelion's aphids, in a bow the ants would not take by themselves. */
const BOW = [70, 10, 106, -15, 112, -66] as const;

function boot(workers = 60) {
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
    { seed: 7, phase: 'established', debug: true, workers, difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR, saves: repository },
  );
  game.start();
  frames.frame(0);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  frames.frames(2 * FPS);
  const ended: Ended[] = [];
  const laid: number[] = [];
  const rejected: string[] = [];
  game.port.on('TrailEnded', (event) => ended.push(event));
  game.port.on('TrailLaid', ({ slot }) => laid.push(slot));
  game.port.on('CommandRejected', ({ reason }) => rejected.push(reason));
  return { game, frames, clock, saves, ended, laid, rejected };
}

const saveOf = (game: GameContainer) => (game.port as LocalSimulationPort).save();
const trailsOf = (game: GameContainer) => saveOf(game).directives?.trails ?? [];

/** How far (x, z) is from the bow's line (mm). */
function offTheBow(x: number, z: number): number {
  let best = Number.POSITIVE_INFINITY;
  const line = [30, 35, ...BOW];
  for (let k = 2; k < line.length; k += 2) {
    const [ax = 0, az = 0, bx = 0, bz = 0] = line.slice(k - 2, k + 2);
    const t = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2);
    const s = Math.max(0, Math.min(1, t));
    best = Math.min(best, Math.hypot(x - ax - (bx - ax) * s, z - az - (bz - az) * s));
  }
  return best;
}

/** The share of the tenders' time on the way spent by the bow, over `minutes`. */
function shareByTheBow({ game, frames }: ReturnType<typeof boot>, minutes: number): number {
  const { agents, moves } = game.work.labor;
  const at = new Float32Array(3);
  let by = 0;
  let all = 0;
  for (let s = 0; s < minutes * 60; s++) {
    frames.frames(FPS);
    for (let i = 0; i < agents.count; i++) {
      if (agents.task[i] !== TASK_TEND || moves.region[i] !== REGION_SURFACE) continue;
      moves.position(i, at, 0);
      const [x = 0, , z = 0] = at;
      // In the middle of the way: by the entrance and the plant every way is the same.
      if (z > -5 || z < -35) continue;
      all++;
      if (offTheBow(x, z) < 8) by++;
    }
  }
  expect(all).toBeGreaterThan(10);
  return by / all;
}

describe('pheromone trails', () => {
  it(
    'are laid by free ants, and then the tenders walk along them',
    () => {
      const wild = shareByTheBow(boot(), 40);
      const run = boot();
      const free = run.game.port.query({ type: 'Squads' })?.free ?? 0;
      run.game.port.send({ type: 'DrawTrail', points: BOW });
      run.frames.frames(3 * FPS);
      expect(run.game.work.labor.agents.countTask(TASK_TRAIL)).toBe(3);
      expect(run.game.port.query({ type: 'Squads' })?.free).toBe(free - 3);
      run.frames.frames(2 * MINUTE);
      expect(run.laid).toEqual([1]);
      expect(run.game.work.labor.agents.countTask(TASK_TRAIL)).toBe(0);
      expect(run.game.port.query({ type: 'Squads' })?.free).toBe(free);
      const led = shareByTheBow(run, 40);
      expect(wild).toBeLessThan(0.3);
      expect(led).toBeGreaterThan(0.7);
      expect(run.rejected).toEqual([]);
    },
    SLOW_MS,
  );

  it(
    'last as long as food comes home along them, and the rain washes them off',
    () => {
      const { game, frames, ended } = boot();
      game.port.send({ type: 'DrawTrail', points: BOW });
      // …to nowhere: north, where nobody comes back from with food (the haulers' ways home run
      // west and south). It starts at the entrance, so how soon it fades varies a little.
      game.port.send({ type: 'DrawTrail', points: [10, 90, 0, 190] });
      for (let m = 0; m < 240 && ended.length === 0; m += 10) frames.frames(10 * MINUTE);
      expect(ended).toEqual([{ type: 'TrailEnded', slot: 2, reason: 'faded' }]);
      expect(trailsOf(game)[0]?.strength).toBeGreaterThan(0.2);
      game.port.send({ type: 'DebugSetWeather', kind: 'rain' });
      frames.frames(25 * MINUTE);
      expect(ended.at(-1)).toEqual({ type: 'TrailEnded', slot: 1, reason: 'washed' });
      expect(trailsOf(game)).toEqual([]);
    },
    SLOW_MS,
  );

  it(
    'are planned in rain, and laid after it',
    () => {
      const { game, frames, laid } = boot();
      game.port.send({ type: 'DebugSetWeather', kind: 'rain' });
      frames.frames(MINUTE);
      game.port.send({ type: 'DrawTrail', points: BOW });
      frames.frames(5 * MINUTE);
      expect(laid).toEqual([]);
      expect(trailsOf(game)[0]).toMatchObject({ strength: 0, laidMm: 0 });
      game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
      frames.frames(3 * MINUTE);
      expect(laid).toEqual([1]);
    },
    SLOW_MS,
  );

  it(
    'go on after loading just as in the game that was saved',
    async () => {
      const { game, frames, clock, saves } = boot();
      game.port.send({ type: 'DrawTrail', points: BOW });
      frames.frames(MINUTE);
      game.port.send({ type: 'DrawTrail', points: [-60, -20, -120, -80] });
      frames.frames(8 * FPS);
      await game.saves?.saveNow();
      const save = saves.at(-1);
      if (!save) throw new Error('the game was saved');
      expect(save.world.labor?.ants.some(({ step }) => step === 'layTrail')).toBe(true);
      const second = resumeAt(save, clock);
      for (let s = 0; s < 180; s++) {
        frames.frames(FPS);
        second.frames.frames(FPS);
        expect(stateHash(second.game)).toBe(stateHash(game));
      }
      expect(trailsOf(second.game)).toHaveLength(2);
    },
    SLOW_MS,
  );

  it(
    'are laid and fade while the player is away too',
    () => {
      const { game, frames, laid, ended } = boot();
      game.port.send({ type: 'DrawTrail', points: BOW });
      frames.frames(2);
      game.debug?.away.controller.jump(60);
      frames.frames(2 * FPS);
      expect(
        laid.length + trailsOf(game).filter(({ strength }) => strength > 0).length,
      ).toBeGreaterThan(0);
      const strength = trailsOf(game)[0]?.strength ?? 0;
      expect(strength).toBeGreaterThan(0.2);
      game.port.send({ type: 'DebugSetWeather', kind: 'rain' });
      frames.frames(2);
      game.debug?.away.controller.jump(60);
      frames.frames(2 * FPS);
      expect(trailsOf(game)).toEqual([]);
      expect(ended.length).toBeLessThanOrEqual(1);
    },
    SLOW_MS,
  );
});
