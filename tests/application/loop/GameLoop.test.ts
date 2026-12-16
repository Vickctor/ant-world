import { DiscardGapPolicy } from '@application/loop/DiscardGapPolicy';
import { FrameStats } from '@application/loop/FrameStats';
import { GameLoop } from '@application/loop/GameLoop';
import type { GapPolicy } from '@application/loop/GapPolicy';
import type { LoopSpeed } from '@application/loop/loopTiming';
import { TimeKeeper } from '@application/loop/TimeKeeper';
import type { SimulationDriver } from '@application/SimulationDriver';
import type { EpochMs } from '@domain/core/units';
import { describe, expect, it, vi } from 'vitest';
import { FakeClock, ManualFrames } from '../../support/fakePlatform';

class FakeDriver implements SimulationDriver {
  readonly stepMs = 20;
  readonly walls: EpochMs[] = [];
  readonly aheads: number[] = [];
  readonly holds: EpochMs[] = [];
  flushes = 0;
  failAt = -1;

  step(wallMs: EpochMs, aheadMs = 0): void {
    if (this.walls.length === this.failAt) {
      throw new Error('boom');
    }
    this.walls.push(wallMs);
    this.aheads.push(aheadMs);
  }

  hold(wallMs: EpochMs): void {
    this.holds.push(wallMs);
  }

  flushEvents(): void {
    this.flushes++;
  }

  get steps(): number {
    return this.walls.length;
  }
}

function setup() {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const driver = new FakeDriver();
  const gaps = new DiscardGapPolicy();
  const stats = new FrameStats();
  const onFatal = vi.fn();
  const onHandlerError = vi.fn();
  const loop = new GameLoop({
    driver,
    timeKeeper: new TimeKeeper(clock),
    frames,
    clock,
    gaps,
    stats,
    onFatal,
    onHandlerError,
  });
  loop.start();
  frames.frame(0); // anchor the time keeper
  return { clock, frames, driver, gaps, stats, loop, onFatal, onHandlerError };
}

describe('GameLoop', () => {
  it('takes one 20 ms step per 20 ms of real time, carrying the remainder', () => {
    const { frames, driver, loop } = setup();
    frames.frames(100, 10); // one second of 10 ms frames
    expect(driver.steps).toBe(50);
    frames.frame(15);
    expect(driver.steps).toBe(50);
    expect(loop.alpha).toBe(0.75);
    expect(loop.alpha).toBeGreaterThanOrEqual(0);
    expect(loop.alpha).toBeLessThan(1);
  });

  it('tells the time it has not stepped yet, and a loaded game goes on with it (M2-02b)', () => {
    const saved = setup();
    saved.frames.frame(33);
    expect(saved.loop.pendingMs).toBe(13);
    const loaded = setup();
    loaded.loop.resume(saved.loop.pendingMs);
    expect(loaded.loop.pendingMs).toBe(13);
    // 7 ms more makes a step in both, not only in the game that never stopped.
    saved.frames.frame(7);
    loaded.frames.frame(7);
    expect([saved.driver.steps, loaded.driver.steps]).toEqual([2, 1]);
    expect([saved.loop.pendingMs, loaded.loop.pendingMs]).toEqual([0, 0]);
    // Never more than a step, whatever a save says.
    loaded.loop.resume(1_000);
    expect(loaded.loop.pendingMs).toBe(20);
  });

  it('stamps every step with the frame wall time and flushes events once per frame', () => {
    const { clock, frames, driver } = setup();
    frames.frame(45);
    expect(driver.walls).toEqual([clock.wall, clock.wall]);
    expect(driver.flushes).toBe(1);
  });

  it('runs faster at the higher speeds', () => {
    const { frames, driver, loop } = setup();
    loop.setSpeed(5);
    frames.frames(50, 20);
    expect(driver.steps).toBe(250);
    expect(() => loop.setSpeed(3 as LoopSpeed)).toThrow(RangeError);
  });

  it('takes no steps while paused, but frame listeners still run', () => {
    const { frames, driver, loop } = setup();
    const listener = vi.fn();
    loop.onFrame(listener);
    loop.setPaused(true);
    frames.frames(30);
    expect(driver.steps).toBe(0);
    expect(listener).toHaveBeenCalledTimes(30);

    loop.stepOnce();
    expect(driver.steps).toBe(1);

    loop.setPaused(false);
    frames.frames(5, 20);
    expect(driver.steps).toBe(1 + 5);
  });

  it('runs the garden ahead of the wall by what the speed adds (MS-01)', () => {
    const { clock, frames, driver, loop } = setup();
    frames.frame(20);
    expect(driver.aheads).toEqual([0]);
    loop.setSpeed(20);
    frames.frame(20);
    // One step's time comes with the wall, nineteen more with the steps.
    expect(driver.aheads).toHaveLength(21);
    expect(driver.aheads.slice(1)).toEqual(Array(20).fill(19));
    const walls = driver.walls.slice(1).map((wall) => clock.wall - wall);
    expect(walls).toEqual(Array.from({ length: 20 }, (_, k) => 19 - k));
  });

  it('holds the model at the wall time while paused, and flushes what commands did (MS-01)', () => {
    const { clock, frames, driver, loop } = setup();
    loop.setPaused(true);
    const before = driver.flushes;
    frames.frame(20);
    expect(driver.holds).toEqual([clock.wall]);
    expect(driver.flushes).toBe(before + 1);
    // A hidden tab while paused is part of the pause.
    frames.frame(600_000);
    expect(driver.holds.at(-1)).toBe(clock.wall);
    expect(driver.steps).toBe(0);
  });

  it('plays slower when the machine cannot keep the speed up (MS-01)', () => {
    const { clock, frames, driver, gaps, loop } = setup();
    loop.setSpeed(20);
    const step = driver.step.bind(driver);
    driver.step = (wall, ahead) => {
      step(wall, ahead);
      clock.monotonic += 3;
    };
    frames.frame(20);
    expect(driver.steps).toBe(4);
    expect(gaps.droppedMs).toBe(400 - 80);
  });

  it('caps the steps of one frame and lets the excess go', () => {
    const { frames, driver, gaps } = setup();
    frames.frame(200); // 10 steps due, at most 3 per frame
    expect(driver.steps).toBe(3);
    expect(gaps.count).toBe(0);
    expect(gaps.droppedMs).toBe(140);
  });

  it('credits at most 250 ms of a slow frame', () => {
    const { frames, driver, loop, gaps } = setup();
    loop.setSpeed(20);
    frames.frame(1_000);
    // Credit: min(1000, 250) × 20 = 5000 ms. Steps: at most 3 × 20 = 60 (1200 ms). Excess: 3800 ms.
    expect(driver.steps).toBe(60);
    expect(gaps.droppedMs).toBe(3_800);
  });

  it('hands a hidden-tab absence to the gap policy instead of simulating it live', () => {
    const { frames, driver, gaps } = setup();
    frames.frame(60_000);
    // The frame itself is stepped like a slow one (3 steps, 10 ms carried, 180 ms let go); the
    // rest is the gap.
    expect(driver.steps).toBe(3);
    expect(gaps.count).toBe(1);
    expect(gaps.totalMs).toBe(60_000 - 250);
    expect(gaps.droppedMs).toBe(250 - 60 - 10);
  });

  it('keeps stepping on a machine that takes over 1.5 s a frame', () => {
    // Software rendering in CI: every frame looks like a short absence. The game slows down,
    // but goes on, so the player's commands still take effect.
    const { frames, driver } = setup();
    frames.frames(4, 1_700);
    expect(driver.steps).toBe(4 * 3);
  });

  it('credits nothing when the wall clock jumps backwards', () => {
    const { clock, frames, driver, gaps } = setup();
    clock.wall -= 3_600_000;
    frames.frame(16);
    expect(driver.steps).toBe(0);
    expect(gaps.count).toBe(0);
  });

  it('stops and reports once when a step throws', () => {
    const { frames, driver, loop, onFatal } = setup();
    driver.failAt = 2;
    frames.frames(10);
    expect(driver.steps).toBe(2);
    expect(loop.running).toBe(false);
    expect(onFatal).toHaveBeenCalledTimes(1);
  });

  it('keeps running when an event handler throws', () => {
    const { frames, driver, loop, onHandlerError } = setup();
    driver.flushEvents = () => {
      throw new Error('handler');
    };
    frames.frames(10);
    expect(loop.running).toBe(true);
    expect(onHandlerError).toHaveBeenCalled();
    expect(driver.steps).toBeGreaterThan(0);
  });

  it('records frame statistics', () => {
    const { frames, stats } = setup();
    frames.frames(60, 20);
    expect(stats.averageFrameMs).toBeCloseTo(20);
    expect(stats.averageSteps).toBeCloseTo(1);
    expect(stats.framesPerSecond).toBeCloseTo(50);
  });

  it('stops delivering frames after stop and unsubscribed listeners', () => {
    const { frames, loop } = setup();
    const listener = vi.fn();
    const off = loop.onFrame(listener);
    frames.frame();
    off();
    frames.frame();
    loop.stop();
    expect(frames.running).toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('takes no live steps while a catch-up runs, and gives it a slice of every frame (M2-05)', () => {
    const clock = new FakeClock();
    const frames = new ManualFrames(clock);
    const driver = new FakeDriver();
    let slices = 0;
    const handled: number[] = [];
    const gaps: GapPolicy = {
      get busy() {
        return handled.length > 0 && slices < 3;
      },
      handle: (gapMs) => handled.push(gapMs),
      drop: () => {},
      work: () => {
        slices++;
      },
    };
    const listener = vi.fn();
    const loop = new GameLoop({
      driver,
      timeKeeper: new TimeKeeper(clock),
      frames,
      clock,
      gaps,
      stats: new FrameStats(),
      onFatal: vi.fn(),
      onHandlerError: vi.fn(),
    });
    loop.onFrame(listener);
    loop.start();
    frames.frame(0);
    frames.frame(60_000);
    expect(handled).toEqual([60_000 - 250]);
    // The gap frame's own share goes to the catch-up too: no step yet, a slice taken.
    expect(driver.steps).toBe(0);
    expect(slices).toBe(1);
    frames.frames(2, 20);
    expect([driver.steps, slices]).toEqual([0, 3]);
    // Done: live steps again, from the frame after, nothing owed.
    frames.frames(2, 20);
    expect([driver.steps, slices]).toEqual([2, 3]);
    expect(listener).toHaveBeenCalledTimes(6);
  });

  it('runs a catch-up to its end while paused, and takes no single step meanwhile', () => {
    const clock = new FakeClock();
    const frames = new ManualFrames(clock);
    const driver = new FakeDriver();
    let slices = 0;
    const handled: number[] = [];
    const gaps: GapPolicy = {
      get busy() {
        return handled.length > 0 && slices < 3;
      },
      handle: (gapMs) => handled.push(gapMs),
      drop: () => {},
      work: () => {
        slices++;
      },
    };
    const loop = new GameLoop({
      driver,
      timeKeeper: new TimeKeeper(clock),
      frames,
      clock,
      gaps,
      stats: new FrameStats(),
      onFatal: vi.fn(),
      onHandlerError: vi.fn(),
    });
    loop.start();
    frames.frame(0);
    frames.frame(60_000);
    expect(slices).toBe(1);
    loop.setPaused(true);
    loop.stepOnce();
    expect(driver.steps).toBe(0);
    frames.frames(3, 20);
    // Caught up, and still paused: no live steps.
    expect([driver.steps, slices, gaps.busy]).toEqual([0, 3, false]);
    loop.stepOnce();
    expect(driver.steps).toBe(1);
  });
});
