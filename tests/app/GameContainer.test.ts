import { GameContainer, type GameOptions } from '@app/GameContainer';
import type {
  LoadResult,
  SaveRepository,
  SaveWriteReport,
} from '@application/ports/SaveRepository';
import type { EpochMs } from '@domain/core/units';
import type { SaveGame } from '@domain/sim/SaveGame';
import { describe, expect, it, vi } from 'vitest';
import { FakeClock, ManualFrames } from '../support/fakePlatform';

/** Keeps the saves in memory. */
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

function boot(options: Partial<GameOptions> = {}, clock = new FakeClock()) {
  const frames = new ManualFrames(clock);
  const saves = new MemoryRepository();
  const game = new GameContainer(
    { seed: 7, phase: 'founding', debug: true, ...options },
    { wallClock: clock, frames, saves },
  );
  game.start();
  frames.frame(0);
  return { game, frames, clock, saves };
}

/** Lets the save's promise callbacks run. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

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

  it('saves while it runs, and a resumed game goes on from the save', async () => {
    const first = boot();
    first.game.debug?.controller.setBioScale(1_000);
    first.frames.frames(70 * 60); // past the autosave period
    await settle();
    const save = first.saves.saved.at(-1)?.game;
    if (!save) throw new Error('an autosave expected');
    const savedHash = first.game.saves?.stats.hash;

    const later = new FakeClock();
    later.wall = save.time.wallMs + 1_000;
    const second = boot(
      { seed: 999, resume: { game: save, copy: 0, problems: [], loadMs: 5 } },
      later,
    );
    const view = second.game.debug?.presenter.getSnapshot();
    expect(view?.start).toMatchObject({ source: 'save', tick: save.time.tick, hash: savedHash });
    expect(view?.seed).toBe(7); // the save's, not the one asked for
    expect(second.game.port.query({ type: 'Time' }).bioScale).toBe(1_000);
  });

  it('counts the time away as a gap, and a clock behind the save as an anomaly', async () => {
    const first = boot();
    first.frames.frames(10);
    await first.game.saves?.saveNow();
    const save = first.saves.saved.at(-1)?.game;
    if (!save) throw new Error('a save expected');
    const resume = { game: save, copy: 0, problems: [], loadMs: 0 };
    const view = (game: GameContainer) => {
      game.debug?.controller.togglePause();
      return game.debug?.presenter;
    };

    const away = new FakeClock();
    away.wall = save.time.wallMs + 8 * 3_600_000;
    const afterAbsence = boot({ resume }, away);
    afterAbsence.frames.frames(20);
    const absence = view(afterAbsence.game);
    afterAbsence.frames.frames(20);
    expect(absence?.getSnapshot()).toMatchObject({ gapCount: 1, lastGapMs: 8 * 3_600_000 });

    const behind = new FakeClock();
    behind.wall = save.time.wallMs - 3_600_000;
    const turnedBack = boot({ resume }, behind);
    turnedBack.frames.frames(20);
    const back = view(turnedBack.game);
    turnedBack.frames.frames(20);
    expect(back?.getSnapshot()).toMatchObject({ gapCount: 0, clockBackCount: 1 });
    expect(back?.getSnapshot().clockOffsetMs).toBeGreaterThan(3_599_000);
  });

  it('starts a new game with the garden, the starting nest and an idle view switch', async () => {
    const { game, saves } = boot();
    expect(game.world.ground.blueprint.sizeMm).toBeGreaterThan(0);
    expect([game.world.nest.sx, game.world.nest.sy]).toEqual([150, 100]);
    expect(game.viewPresenter.getSnapshot()).toEqual({ active: null, switching: false });
    game.views.toggle(); // no 3D view: nothing happens
    await game.saves?.saveNow();
    expect(saves.saved.at(-1)?.game.world.nest).not.toBeNull();
  });

  it('gives a save from before M1-01, without a nest, the starting nest', async () => {
    const first = boot();
    await first.game.saves?.saveNow();
    const save = first.saves.saved.at(-1)?.game;
    if (!save) throw new Error('a save expected');
    const old: SaveGame = { ...save, world: { ...save.world, nest: null } };
    const { game } = boot({ resume: { game: old, copy: 0, problems: [], loadMs: 0 } });
    expect(game.world.nest.sx).toBe(150);
  });

  it('follows the 3D view once it attaches its switch', () => {
    const { game, frames } = boot();
    let active: 'garden' | 'slice' = 'garden';
    game.views.attach({
      get active() {
        return active;
      },
      switching: false,
      show: (view) => {
        active = view;
      },
    });
    game.views.toggle();
    frames.frames(20); // past the presenters' 250 ms
    expect(game.viewPresenter.getSnapshot()).toEqual({ active: 'slice', switching: false });
  });
});
