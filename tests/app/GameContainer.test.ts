import { GameContainer, type GameOptions } from '@app/GameContainer';
import { describe, expect, it, vi } from 'vitest';
import { FakeClock, ManualFrames } from '../support/fakePlatform';

function boot(options: Partial<GameOptions> = {}) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 7, phase: 'founding', debug: true, ...options },
    { wallClock: clock, frames },
  );
  game.start();
  frames.frame(0);
  return { game, frames, clock };
}

describe('GameContainer', () => {
  it('runs the simulation in real time from the frame loop', () => {
    const { game, frames } = boot();
    frames.frames(100, 10);
    const time = game.port.query({ type: 'Time' });
    expect(time.tick).toBe(50);
    expect(time.simMs).toBe(1_000);
    expect(time.bioMs).toBe(200_000); // founding: ×200
  });

  it('feeds the HUD at most four times a second', () => {
    const { game, frames } = boot();
    const listener = vi.fn();
    game.hud.subscribe(listener);
    game.port.send({ type: 'DebugSetPhase', phase: 'established' });
    frames.frames(3);
    expect(game.hud.getSnapshot().phase).toBe('founding'); // not refreshed yet
    frames.frames(15); // past 250 ms
    expect(game.hud.getSnapshot().phase).toBe('established');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('lets the debug panel pause, step, speed up and accelerate biology', () => {
    const { game, frames } = boot();
    const debug = game.debug;
    if (!debug) throw new Error('debug tools expected');
    const tick = () => game.port.query({ type: 'Time' }).tick;

    debug.controller.togglePause();
    const paused = tick();
    frames.frames(60);
    expect(tick()).toBe(paused);
    debug.controller.step();
    expect(tick()).toBe(paused + 1);
    debug.controller.togglePause();

    debug.controller.setSpeed(4);
    const before = tick();
    frames.frames(50, 20);
    expect(tick() - before).toBe(200);

    debug.controller.setBioScale(10_000);
    frames.frames(1);
    expect(game.port.query({ type: 'Time' }).bioScale).toBe(10_000);
  });

  it('shows the seed, the state hash and the last rejected command in the debug view', () => {
    const { game, frames } = boot({ phase: 'established' });
    const debug = game.debug;
    if (!debug) throw new Error('debug tools expected');
    debug.controller.setPhase('established'); // already there: rejected
    frames.frames(20);
    debug.controller.togglePause(); // freeze the state, then let the panel refresh
    frames.frames(20);
    const view = debug.presenter.getSnapshot();
    expect(view.seed).toBe(7);
    expect(view.lastRejection).toBe('no-change');
    expect(view.stateHash).toBe(game.port.query({ type: 'StateHash' }));
  });

  it('is reproducible: the same seed and inputs give the same state', () => {
    const run = () => {
      const { game, frames } = boot();
      game.debug?.controller.setBioScale(1_000);
      frames.frames(120);
      return game.port.query({ type: 'StateHash' });
    };
    expect(run()).toBe(run());
  });

  it('has no debug tools without ?debug, and stops its loop on dispose', () => {
    const { game, frames } = boot({ debug: false });
    expect(game.debug).toBeNull();
    game.dispose();
    expect(frames.running).toBe(false);
  });
});
