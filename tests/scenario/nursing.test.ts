import { GameContainer, type GameOptions } from '@app/GameContainer';
import type {
  LoadResult,
  SaveRepository,
  SaveWriteReport,
} from '@application/ports/SaveRepository';
import { BROOD_BALANCE } from '@content/balance/brood';
import { TIME_BALANCE } from '@content/balance/time';
import { LASIUS_NIGER } from '@content/species/lasiusNiger';
import type { BroodStage } from '@domain/colony/Brood';
import { type EpochMs, MS_PER_DAY } from '@domain/core/units';
import {
  STATE_WORKING,
  STEP_CARRY_BROOD,
  STEP_DOZE,
  STEP_FEED,
  STEP_FEED_QUEEN,
  STEP_FILL,
  TASK_CLEAN,
  TASK_HAUL,
  TASK_NURSE,
  TASK_SCOUT,
  TASK_TEND,
} from '@domain/labor/AntAgents';
import { ANT_CLIP_FEED, SNAPSHOT_VISUAL_BYTES } from '@domain/sim/RenderSnapshot';
import type { SaveGame } from '@domain/sim/SaveGame';
import { REGION_NEST } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';

/**
 * Nursing and the division of labour by age, end to end (M2-02, ADR-0032): the whole game,
 * headless, with forty workers of the starting colony's mixed ages, young to look after, and
 * food on the garden.
 */
const FPS = 60;
const SLOW_MS = 180_000;
/** The deep brood chamber (the queen's) and the shallow one, by Zone.id. */
const DEEP = 1;
const SHALLOW = 2;

class MemoryRepository implements SaveRepository {
  readonly saved: { game: SaveGame; savedAt: EpochMs }[] = [];

  load(): Promise<LoadResult> {
    return Promise.resolve({ kind: 'empty' });
  }

  save(game: SaveGame, savedAt: EpochMs): Promise<SaveWriteReport> {
    this.saved.push({ game, savedAt });
    return Promise.resolve({ bytes: 1 });
  }
}

function boot(seed = 11, options: Partial<GameOptions> = {}, clock = new FakeClock()) {
  const frames = new ManualFrames(clock);
  const saves = new MemoryRepository();
  const game = new GameContainer(
    { seed, phase: 'established', debug: true, workers: 40, ...options },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR, saves },
  );
  game.start();
  frames.frame(0);
  // The garden's weather starts with its first step (a second in).
  frames.frames(2 * FPS);
  return { game, frames, saves, clock };
}

const OUTSIDE_TASKS: readonly number[] = [TASK_SCOUT, TASK_HAUL, TASK_TEND, TASK_CLEAN];

describe('nursing', () => {
  it(
    'keeps the young workers mostly inside, nursing, and the old ones mostly outside',
    () => {
      const { game, frames } = boot();
      game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
      game.port.send({ type: 'DebugAddBrood', stage: 'larva', count: 20 });
      game.port.send({ type: 'DebugAddBrood', stage: 'egg', count: 30 });
      for (const kind of ['biscuit', 'apple', 'insect', 'seeds'] as const) {
        game.port.send({ type: 'DebugDropFood', kind });
      }
      const { agents } = game.work.labor;
      const workers: number[] = [];
      for (let i = 0; i < agents.count; i++) if (agents.caste(i) === 'worker') workers.push(i);
      // Oldest first.
      workers.sort((a, b) => (agents.bornAt[a] ?? 0) - (agents.bornAt[b] ?? 0));
      const outside = new Map<number, number>();
      const nursing = new Map<number, number>();
      let samples = 0;
      // Five minutes of play, a look every five seconds once they have settled in.
      frames.frames(30 * FPS);
      for (let s = 0; s < 60; s++) {
        frames.frames(5 * FPS);
        samples++;
        for (const i of workers) {
          const task = agents.task[i] ?? 0;
          if (OUTSIDE_TASKS.includes(task)) outside.set(i, (outside.get(i) ?? 0) + 1);
          if (task === TASK_NURSE) nursing.set(i, (nursing.get(i) ?? 0) + 1);
        }
      }
      const third = Math.floor(workers.length / 3);
      const share = (counts: Map<number, number>, group: readonly number[]) =>
        group.reduce((sum, i) => sum + (counts.get(i) ?? 0), 0) / (group.length * samples);
      const old = workers.slice(0, third);
      const young = workers.slice(-third);
      // The acceptance of M2-02: the young mostly inside, the old mostly outside.
      expect(share(outside, old)).toBeGreaterThan(0.5);
      expect(share(outside, young)).toBeLessThan(0.1);
      // The young are the nurses; the old never nurse.
      expect(share(nursing, young)).toBeGreaterThan(0.5);
      expect(share(nursing, old)).toBe(0);
      // And the order holds ant by ant: every nurse is younger than every forager now.
      const now = game.port.query({ type: 'Time' }).bioMs;
      const age = (i: number) => (now - (agents.bornAt[i] ?? 0)) / MS_PER_DAY;
      const nurses = workers.filter((i) => agents.task[i] === TASK_NURSE);
      const out = workers.filter((i) => OUTSIDE_TASKS.includes(agents.task[i] ?? 0));
      expect(nurses.length).toBeGreaterThan(0);
      expect(out.length).toBeGreaterThan(0);
      expect(Math.max(...nurses.map(age))).toBeLessThan(Math.min(...out.map(age)));
      game.dispose();
    },
    SLOW_MS,
  );

  it(
    'feeds the larvae and the queen with the feed clip, as many nurses as they want',
    () => {
      const { game, frames } = boot(12);
      game.port.send({ type: 'DebugAddBrood', stage: 'larva', count: 24 });
      const { agents } = game.work.labor;
      const seen = new Set<number>();
      const before = new Uint8Array(agents.capacity);
      let feedClips = 0;
      for (let f = 0; f < 3 * 60 * FPS; f += 10) {
        frames.frames(10);
        const snapshot = game.snapshots.current;
        for (let i = 0; i < agents.count; i++) {
          const step = agents.step[i] ?? 0;
          const was = before[i];
          before[i] = step;
          if (agents.task[i] !== TASK_NURSE) continue;
          seen.add(step);
          // At work, past the tick it walked up in: head down, as a forager hands food over.
          const feeding = step === STEP_FEED || step === STEP_FEED_QUEEN || step === STEP_FILL;
          if (feeding && was === step && agents.state[i] === STATE_WORKING) {
            expect(snapshot.antVisual[i * SNAPSHOT_VISUAL_BYTES + 2]).toBe(ANT_CLIP_FEED);
            feedClips++;
          }
        }
      }
      expect(seen.has(STEP_FILL)).toBe(true);
      expect(seen.has(STEP_FEED)).toBe(true);
      expect(seen.has(STEP_FEED_QUEEN)).toBe(true);
      expect(feedClips).toBeGreaterThan(0);
      const brood = game.port.query({ type: 'Brood' });
      // 24 larvae want 8 nurses, the queen 2; forty workers have them to spare.
      expect(brood?.nursesWanted).toBe(10);
      expect(brood?.nurses).toBe(10);
      expect(brood?.care).toBe(1);
      expect(brood?.fed).toBe(1);
      game.dispose();
    },
    SLOW_MS,
  );

  it(
    'nurses new young at night at once: the young keep no daily rhythm, the old doze',
    () => {
      const { game, frames } = boot(15);
      game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
      game.port.send({ type: 'DebugSetTimeOfDay', minute: 0 });
      // A minute into the night: the old workers in the nest doze off.
      frames.frames(60 * FPS);
      expect(game.port.query({ type: 'Day' })?.phase).toBe('night');
      game.port.send({ type: 'DebugAddBrood', stage: 'larva', count: 15 });
      const brood = () => game.port.query({ type: 'Brood' });
      frames.frames(10);
      expect(brood()?.larvae).toBe(15);
      let seconds = 0;
      while (seconds < 60 && brood()?.nurses !== brood()?.nursesWanted) {
        frames.frames(FPS);
        seconds++;
      }
      // 15 larvae want 5 nurses and the queen 2: all at work within a few strolls.
      expect(brood()?.nursesWanted).toBe(7);
      expect(seconds).toBeLessThan(30);
      const { agents } = game.work.labor;
      const now = game.port.query({ type: 'Time' }).bioMs;
      const midDays = LASIUS_NIGER.workAffinity.nurse.midDays;
      let oldDozing = 0;
      for (let i = 0; i < agents.count; i++) {
        if (agents.caste(i) !== 'worker') continue;
        const age = (now - (agents.bornAt[i] ?? 0)) / MS_PER_DAY;
        if (age < midDays) expect(agents.step[i]).not.toBe(STEP_DOZE);
        else if (agents.step[i] === STEP_DOZE) oldDozing++;
      }
      expect(oldDozing).toBeGreaterThan(0);
      game.dispose();
    },
    SLOW_MS,
  );

  it(
    'carries the pupae up to the drier chamber in a drought, and the eggs and larvae stay wet',
    () => {
      const { game, frames } = boot(13);
      game.port.send({ type: 'DebugAddBrood', stage: 'pupa', count: 6 });
      game.port.send({ type: 'DebugAddBrood', stage: 'larva', count: 4 });
      game.port.send({ type: 'DebugAddBrood', stage: 'egg', count: 10 });
      // A drought dries the shallow chamber first; the garden's hours pass fast.
      game.port.send({ type: 'DebugSetWeather', kind: 'drought' });
      game.port.send({ type: 'DebugSetWorldScale', scale: TIME_BALANCE.debug.maxWorldScale });
      const brood = () => game.port.query({ type: 'Brood' });
      const countIn = (stage: BroodStage, zone: number) =>
        (brood()?.cohorts ?? []).reduce(
          (n, c) => (c.stage === stage && c.zone === zone ? n + c.count : n),
          0,
        );
      let carrying = false;
      const { agents } = game.work.labor;
      for (let s = 0; s < 6 * 60 && countIn('pupa', SHALLOW) < 6; s++) {
        frames.frames(FPS);
        for (let i = 0; i < agents.count; i++) {
          if (agents.step[i] === STEP_CARRY_BROOD) carrying = true;
        }
      }
      const info = brood();
      const moisture = (zone: number) => info?.chambers.find((c) => c.zone === zone)?.moisture;
      expect(moisture(SHALLOW)).toBeLessThan((moisture(DEEP) ?? 0) - BROOD_BALANCE.siting.margin);
      expect(info?.sites).toEqual({ egg: DEEP, larva: DEEP, pupa: SHALLOW });
      expect(carrying).toBe(true);
      expect(countIn('pupa', SHALLOW)).toBe(6);
      expect(countIn('pupa', DEEP)).toBe(0);
      expect(countIn('egg', DEEP)).toBeGreaterThanOrEqual(10);
      expect(countIn('larva', DEEP)).toBe(4);
      // Carried, not made or lost: the pupae are one cohort again.
      expect(info?.pupae).toBe(6);
      expect(info?.cohorts.filter((c) => c.stage === 'pupa')).toHaveLength(1);
      // The nurses stay in the nest.
      for (let i = 0; i < agents.count; i++) {
        if (agents.task[i] === TASK_NURSE) {
          expect(game.work.labor.moves.region[i]).toBe(REGION_NEST);
        }
      }
      game.dispose();
    },
    SLOW_MS,
  );

  it(
    'goes on after a load exactly as if it had never stopped, a pupa in a nurse’s jaws',
    async () => {
      const clock = new FakeClock();
      const first = boot(14, {}, clock);
      first.game.port.send({ type: 'DebugAddBrood', stage: 'pupa', count: 5 });
      first.game.port.send({ type: 'DebugAddBrood', stage: 'larva', count: 6 });
      first.game.port.send({ type: 'DebugSetWeather', kind: 'drought' });
      first.game.port.send({
        type: 'DebugSetWorldScale',
        scale: TIME_BALANCE.debug.maxWorldScale,
      });
      const { agents } = first.game.work.labor;
      const carrying = () => {
        for (let i = 0; i < agents.count; i++) if (agents.step[i] === STEP_CARRY_BROOD) return true;
        return false;
      };
      for (let f = 0; f < 6 * 60 * FPS && !carrying(); f += 10) first.frames.frames(10);
      expect(carrying()).toBe(true);
      await first.game.saves?.saveNow();
      const save = first.saves.saved.at(-1);
      if (!save) throw new Error('a save expected');
      expect(save.game.world.labor?.ants.some((ant) => ant.step === 'carryBrood')).toBe(true);
      // Both games paused and stepped by hand, one step a frame, from the same wall time: the
      // loop's time left over between frames is not part of a save, and the clock's state (its
      // hash too) holds the wall time of each step.
      first.game.loop.setPaused(true);
      const secondClock = new FakeClock();
      secondClock.wall = clock.wall;
      const secondFrames = new ManualFrames(secondClock);
      const second = new GameContainer(
        {
          seed: 999,
          phase: 'established',
          debug: true,
          resume: { game: save.game, copy: 0, problems: [], loadMs: 0 },
        },
        { wallClock: secondClock, frames: secondFrames, calendar: DAYTIME_CALENDAR },
      );
      second.start();
      second.loop.setPaused(true);
      secondFrames.frame(0);
      const hash = (game: GameContainer) => game.port.query({ type: 'StateHash' });
      expect(hash(second)).toBe(hash(first.game));
      for (let i = 0; i < 30 * FPS; i++) {
        first.frames.frame();
        secondFrames.frame();
        first.game.loop.stepOnce();
        second.loop.stepOnce();
        if (i % FPS === 0) expect(hash(second)).toBe(hash(first.game));
      }
      expect(hash(second)).toBe(hash(first.game));
      // The pupa was put down in both, and nursing goes on the same.
      const brood = (game: GameContainer) => game.port.query({ type: 'Brood' });
      expect(brood(second)?.cohorts).toEqual(brood(first.game)?.cohorts);
      expect(brood(second)?.nurses).toBe(brood(first.game)?.nurses);
      first.game.dispose();
      second.dispose();
    },
    SLOW_MS,
  );
});
