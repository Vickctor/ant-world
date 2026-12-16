import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';

/**
 * Pause and the game's speeds (MS-01, ADR-0061), end to end: the same garden hour is the same
 * whatever the speed was, the pause stops the garden but not the player, and what wants the
 * player slows the game down.
 */
const MINUTE = 60_000;

function boot() {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 5, phase: 'established', debug: true, workers: 40 },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  const time = () => game.port.query({ type: 'Time' });
  const hash = () => game.port.query({ type: 'StateHash' });
  return { game, clock, frames, time, hash };
}

describe('the game speed', () => {
  it('lives the same garden at 1×, 5× and 20×, only sooner', () => {
    const results = ([1, 5, 20] as const).map((speed) => {
      const { game, frames, time, hash } = boot();
      game.port.send({ type: 'DebugDropFood', kind: 'seeds' });
      frames.frame(20);
      const { wallMs, worldMs, tick } = time();
      game.speed.setSpeed(speed);
      // Ten minutes: over a food slot, and the ants go for the food meanwhile.
      frames.frames((10 * MINUTE) / 20 / speed, 20);
      const now = time();
      return {
        ticks: now.tick - tick,
        gardenMs: Math.round(now.worldMs - worldMs),
        wallMs: (now.wallMs - wallMs) * speed,
        hash: hash(),
      };
    });
    for (const result of results) {
      expect(result).toEqual({ ...results[0] });
      expect(result).toMatchObject({ ticks: 30_000, gardenMs: 600_000, wallMs: 600_000 });
    }
  }, 120_000);

  it('stands while paused, takes commands, and never makes the pause up', () => {
    const { game, frames, time, hash } = boot();
    frames.frames(120);
    const before = time();
    game.speed.togglePause();
    const still = hash();
    frames.frames(60);
    expect(hash()).toBe(still);
    // The mark is there at once, without a step.
    game.port.send({ type: 'MarkChamber', purpose: 'brood', x: 120, y: 11 });
    frames.frame();
    expect(game.port.query({ type: 'Digging' })?.marks).toHaveLength(1);
    frames.frame(60 * MINUTE);
    expect(time().tick).toBe(before.tick);
    expect(time().worldMs).toBe(before.worldMs);

    // A game saved in the pause goes on from its wall time: the hour is no absence.
    const saved = (game.port as LocalSimulationPort).save(0);
    expect(saved.time.wallMs).toBe(time().wallMs);
    expect(saved.time.worldMs).toBeLessThan(saved.time.wallMs);

    game.speed.togglePause();
    frames.frames(50, 20);
    expect(time().tick - before.tick).toBe(50);
    expect(time().worldMs - before.worldMs).toBe(1_000);
  });

  it('keeps the garden ahead when the game goes on at the wall’s pace', () => {
    const { game, frames, time } = boot();
    frames.frame(20);
    game.speed.setSpeed(20);
    frames.frames(3_000, 20);
    const ahead = time().worldMs - time().wallMs;
    expect(Math.round(ahead)).toBe(19 * MINUTE);
    // A hidden tab: the absence passes in real time.
    frames.frame(30 * MINUTE);
    for (let i = 0; i < 2_000 && game.catchUp.gaps.busy; i++) frames.frame(20);
    game.speed.setSpeed(1);
    expect((time().worldMs - time().wallMs - ahead) / MINUTE).toBeLessThan(20);
    expect((time().worldMs - time().wallMs - ahead) / MINUTE).toBeGreaterThanOrEqual(0);
  }, 60_000);
});
