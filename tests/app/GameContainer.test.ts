import { GameContainer, type GameOptions } from '@app/GameContainer';
import type {
  LoadResult,
  SaveRepository,
  SaveWriteReport,
} from '@application/ports/SaveRepository';
import { STARTING_COLONY } from '@content/balance/colony';
import { Ant } from '@domain/colony/Ant';
import type { EpochMs } from '@domain/core/units';
import type { SaveGame } from '@domain/sim/SaveGame';
import { REGION_NEST, REGION_SURFACE } from '@domain/world/Region';
import { zoneFor } from '@domain/world/Zone';
import { describe, expect, it, vi } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';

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
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR, saves },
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

    debug.controller.setSpeed(5);
    const before = tick();
    frames.frames(50, 20);
    expect(tick() - before).toBe(250);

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

  it("saves a second after the player's command, without waiting for the period (M2-04)", async () => {
    const { game, frames, saves } = boot();
    frames.frames(2 * 60); // the first autosave is a minute away
    await settle();
    expect(saves.saved).toHaveLength(0);
    game.settings.setFollowDay(false);
    frames.frames(30);
    await settle();
    expect(saves.saved).toHaveLength(0);
    frames.frames(40);
    await settle();
    expect(saves.saved).toHaveLength(1);
    expect(saves.saved[0]?.game.world.day?.follow).toBe(false);
  });

  it('has no saves page without an archive of copies', () => {
    expect(boot().game.savesPage).toBeNull();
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

  it('starts a new game with a named queen and twelve workers, saved with the game', async () => {
    const { game, saves } = boot();
    await game.saves?.saveNow();
    const colony = saves.saved.at(-1)?.game.world.colony;
    expect(colony?.ants.filter((ant) => ant.caste === 'worker')).toHaveLength(12);
    const queen = colony?.ants.find((ant) => ant.caste === 'queen');
    expect(queen?.chamber).toBe(zoneFor(game.world.zones, 'brood')?.id);
    expect(new Set(colony?.ants.map((ant) => ant.name)).size).toBe(13);
    expect(game.snapshots.current.antCount).toBe(13);
  });

  it('keeps the queen in the brood chamber while the workers go in and out', () => {
    const { game, frames } = boot({ phase: 'established' });
    const { moves } = game.work.labor;
    const countIn = (region: number) =>
      moves.region.subarray(0, moves.count).filter((r) => r === region).length;
    const brood = zoneFor(game.world.zones, 'brood');
    if (!brood) throw new Error('a brood chamber expected');
    const voxel = 2;
    const at = new Float32Array(3);
    let outside = 0;
    let inside = 0;
    for (let second = 0; second < 90; second++) {
      frames.frames(60);
      // The queen is the first ant.
      expect(moves.region[0]).toBe(REGION_NEST);
      moves.position(0, at, 0);
      expect(Math.abs((at[0] ?? 0) / voxel - brood.x)).toBeLessThan(brood.radiusX + 2);
      expect(Math.abs((at[1] ?? 0) / voxel - brood.y)).toBeLessThan(brood.radiusY + 3);
      outside = Math.max(outside, countIn(REGION_SURFACE));
      inside = Math.max(inside, countIn(REGION_NEST) - 1);
    }
    expect(outside).toBeGreaterThan(2);
    expect(inside).toBeGreaterThan(2);
  });

  it('answers the colony as plain data, and shows it in the debug panel', () => {
    const { game, frames } = boot({ phase: 'established' });
    const info = game.port.query({ type: 'Colony' });
    expect(info?.ants).toHaveLength(13);
    expect(info?.ants[0]).toMatchObject({ id: 1, caste: 'queen' });
    // Plain data, not the model's ants.
    expect(info?.ants[0]).not.toBeInstanceOf(Ant);
    expect(Object.keys(info?.ants[0] ?? {}).sort()).toEqual(['bornAt', 'caste', 'id', 'name']);
    frames.frames(30);
    const ants = game.port.query({ type: 'Colony' })?.ants ?? [];
    const colony = game.debug?.presenter.getSnapshot().colony;
    expect(colony?.queen).toBe(ants[0]?.name);
    expect(colony?.workers).toEqual(ants.slice(1).map((ant) => ant.name));
    expect(colony?.outside).toBe(
      game.work.labor.moves.region
        .subarray(0, game.work.labor.moves.count)
        .filter((region) => region === REGION_SURFACE).length,
    );
  });

  it('says what an ant is doing and where: the queen rests or walks in the brood chamber', () => {
    const { game, frames } = boot({ phase: 'established' });
    frames.frames(60);
    const queen = game.port.query({ type: 'Ant', id: 1 });
    expect(queen).toMatchObject({ id: 1, caste: 'queen' });
    expect(queen?.activity).toMatchObject({ region: REGION_NEST, chamber: 'brood' });
    expect(['walking', 'resting']).toContain(queen?.activity?.kind);
    expect(game.port.query({ type: 'Ant', id: 99 })).toBeNull();
  });

  it("opens the picked ant's card at once, and renames the ant from it", () => {
    const { game, frames } = boot({ phase: 'established' });
    const ant = game.port.query({ type: 'Ant', id: 5 });
    game.selection.select(5);
    const card = game.antCard.getSnapshot();
    expect(card.following).toBe(true);
    expect(card.card).toMatchObject({ id: 5, name: ant?.name, caste: 'worker' });
    expect(card.card?.ageDays).toBeGreaterThanOrEqual(STARTING_COLONY.workerAgeDays[0]);
    expect(card.card?.ageDays).toBeLessThanOrEqual(STARTING_COLONY.workerAgeDays[1]);
    expect(['garden', 'tunnel', 'brood', 'store']).toContain(card.card?.place);

    game.selection.rename('Kis Bors');
    frames.frames(30);
    expect(game.antCard.getSnapshot().card?.name).toBe('Kis Bors');
    expect(game.port.query({ type: 'Ant', id: 5 })?.name).toBe('Kis Bors');

    game.selection.clear();
    expect(game.antCard.getSnapshot()).toEqual({ card: null, following: false, observed: null });
  });

  it('resumes with the saved colony, names and all', async () => {
    const first = boot();
    await first.game.saves?.saveNow();
    const save = first.saves.saved.at(-1)?.game;
    if (!save) throw new Error('a save expected');
    const second = boot({ seed: 999, resume: { game: save, copy: 0, problems: [], loadMs: 0 } });
    await second.game.saves?.saveNow();
    expect(second.saves.saved.at(-1)?.game.world.colony).toEqual(save.world.colony);
    // A save from before M1-02 gets the starting colony.
    const old: SaveGame = { ...save, world: { ...save.world, colony: null } };
    const third = boot({ resume: { game: old, copy: 0, problems: [], loadMs: 0 } });
    expect(third.game.work.labor.agents.count).toBe(13);
  });

  it('eats from its stores: with biology accelerated the meters fall', () => {
    const { game, frames } = boot({ phase: 'established' });
    frames.frames(20);
    const full = game.hud.getSnapshot().needs;
    expect(full.map((need) => [need.kind, need.level, need.status])).toEqual([
      ['sugar', 100, 'ok'],
      ['protein', 100, 'ok'],
      ['water', 100, 'ok'],
      // A new garden's soil: moist enough, not wet.
      ['humidity', 75, 'ok'],
      // A clean nest (M1-10).
      ['cleanliness', 100, 'ok'],
    ]);
    // About two real days at the normal tempo (ADR-0022).
    const hours = (full[0]?.minutesLeft ?? 0) / 60;
    expect(hours).toBeGreaterThan(46);
    expect(hours).toBeLessThanOrEqual(48);

    // Ten biological days at ×10 000: 86.4 s of motion time.
    game.debug?.controller.setBioScale(10_000);
    frames.frames(5_200, 1_000 / 60);
    const needs = game.port.query({ type: 'Needs' });
    // Ten days of a quarter of the meter, and more: the young hatch and eat too (M2-09).
    expect(needs?.sugar.level).toBeGreaterThan(50);
    expect(needs?.sugar.level).toBeLessThan(80);
    const shown = game.hud.getSnapshot().needs;
    expect(shown[0]?.level).toBeLessThan(80);
    expect(shown[1]?.level).toBeLessThan(80);
  });

  it('gives a save from before the stores the starting reserve, eaten from then on', async () => {
    const first = boot({ phase: 'established' });
    first.game.debug?.controller.setBioScale(10_000);
    first.frames.frames(3_600); // a minute: almost seven biological days
    await first.game.saves?.saveNow();
    const save = first.saves.saved.at(-1)?.game;
    const colony = save?.world.colony;
    if (!save || !colony) throw new Error('a save expected');
    expect(save.time.bioMs).toBeGreaterThan(6 * 86_400_000);
    const { economy: _economy, ...systems } = save.systems;
    const old: SaveGame = {
      ...save,
      systems,
      world: { ...save.world, colony: { ...colony, stores: null } },
    };
    const { game, frames } = boot({ resume: { game: old, copy: 0, problems: [], loadMs: 0 } });
    frames.frames(120);
    // Full, less the two seconds since (the save keeps its ×10 000): the seven days before
    // the save, 17 % of the meter, were not charged to it.
    const level = game.port.query({ type: 'Needs' })?.sugar.level ?? 0;
    expect(level).toBeLessThan(100);
    expect(level).toBeGreaterThan(99);
  });

  it('brings food to the garden: with the garden’s time accelerated, pieces turn up', () => {
    const { game, frames } = boot({ phase: 'established' });
    frames.frames(30);
    const empty = game.port.query({ type: 'Food' });
    expect(empty?.items).toEqual([]);
    // The same answer while nothing changed.
    expect(game.port.query({ type: 'Food' })).toBe(empty);

    // Twenty seconds at ×600: twenty ten-minute slots, about eight pieces.
    game.debug?.controller.setWorldScale(600);
    frames.frames(1_200);
    game.port.send({ type: 'DebugSeeGarden' });
    frames.frames(2);
    const food = game.port.query({ type: 'Food' });
    expect(food?.items.length).toBeGreaterThan(2);
    expect(food).not.toBe(empty);
    const time = game.port.query({ type: 'Time' });
    expect(time.worldScaleOverride).toBe(600);
    expect(time.worldMs - time.wallMs).toBeGreaterThan(3 * 3_600_000);
    const debug = game.debug?.presenter.getSnapshot();
    expect(debug?.food?.count).toBe(food?.items.length);
    expect(debug?.worldScaleOverride).toBe(600);
  });

  it('follows the 3D view once it attaches its switch', () => {
    const { game, frames } = boot();
    let active: 'garden' | 'slice' = 'garden';
    game.views.attach({
      get active() {
        return active;
      },
      switching: false,
      closeness: 0,
      show: (view) => {
        active = view;
      },
    });
    game.views.toggle();
    frames.frames(20); // past the presenters' 250 ms
    expect(game.viewPresenter.getSnapshot()).toEqual({ active: 'slice', switching: false });
  });
});
