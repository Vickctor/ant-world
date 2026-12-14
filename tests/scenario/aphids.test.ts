import { GameContainer, type GameOptions } from '@app/GameContainer';
import type {
  LoadResult,
  SaveRepository,
  SaveWriteReport,
} from '@application/ports/SaveRepository';
import type { EpochMs } from '@domain/core/units';
import { STEP_TEND, TASK_TEND } from '@domain/labor/AntAgents';
import type { SaveGame } from '@domain/sim/SaveGame';
import { REGION_PLANT } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';

/**
 * Tending aphids, end to end (M1-07, ADR-0025): the whole game, headless. A scout finds the
 * aphids on the dandelion's flower stalk and brings their honeydew home; nestmates climb up,
 * milk them and carry honeydew in.
 */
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

const FPS = 60;
const STRIDE = 10;

function boot(options: Partial<GameOptions> = {}, clock = new FakeClock()) {
  const frames = new ManualFrames(clock);
  const saves = new MemoryRepository();
  const game = new GameContainer(
    { seed: 7, phase: 'established', debug: true, ...options },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR, saves },
  );
  game.start();
  frames.frame(0);
  frames.frames(5);
  return { game, frames, clock, saves };
}

const sugar = (game: GameContainer) => game.port.query({ type: 'Needs' })?.sugar.storeMg ?? 0;

describe('tending aphids', () => {
  it('finds them, climbs to them, milks them and carries the honeydew home', () => {
    const { game, frames } = boot();
    const found: number[] = [];
    game.port.on('AphidsFound', (e) => found.push(e.plant));
    const { agents, moves, jobs } = game.work.labor;
    const plant = game.world.ground.blueprint.plants[0];
    if (!plant) throw new Error('the garden has a plant');
    const base = game.world.ground.plantBase(plant);
    const pos = new Float32Array(3);
    let highest = 0;
    let tending = 0;
    let trips = 0;
    let rises = 0;
    let before = sugar(game);
    for (let i = 0; i < (30 * 60 * FPS) / STRIDE; i++) {
      frames.frames(STRIDE);
      for (let a = 0; a < agents.count; a++) {
        if ((moves.region[a] ?? 0) < REGION_PLANT) continue;
        moves.position(a, pos, 0);
        highest = Math.max(highest, (pos[1] ?? 0) - base);
        if (agents.task[a] === TASK_TEND && agents.step[a] === STEP_TEND) tending++;
      }
      for (const job of jobs.jobs) expect(job.taken).toBeLessThanOrEqual(job.slots);
      const now = game.port.query({ type: 'Labor' })?.trips.tendAphids.count ?? 0;
      const stored = sugar(game);
      // A trip home from the aphids puts its honeydew in the stores.
      if (now > trips && stored > before + 1e-9) rises++;
      trips = now;
      before = stored;
    }
    expect(found).toEqual([0]);
    // Up the stalk to the aphids, 46 mm and more above the ground.
    expect(highest).toBeGreaterThan(46);
    expect(tending).toBeGreaterThan(0);
    expect(trips).toBeGreaterThanOrEqual(3);
    expect(rises).toBeGreaterThanOrEqual(2);
    const aphids = game.port.query({ type: 'Aphids' })?.colonies[0];
    expect(aphids?.known).toBe(true);
    expect(game.port.query({ type: 'Labor' })?.jobs.map((job) => job.kind)).toContain('tendAphids');
  });

  it('goes on after a load exactly as if it had never stopped, ants up the stalk too', async () => {
    const clock = new FakeClock();
    const first = boot({ seed: 7 }, clock);
    const { moves } = first.game.work.labor;
    const onPlant = () => {
      for (let a = 0; a < moves.count; a++) if ((moves.region[a] ?? 0) >= REGION_PLANT) return true;
      return false;
    };
    first.frames.frames(12 * 60 * FPS);
    for (let s = 0; s < 10 * 60 && !onPlant(); s++) first.frames.frames(FPS);
    expect(onPlant()).toBe(true);
    await first.game.saves?.saveNow();
    const save = first.saves.saved.at(-1);
    if (!save) throw new Error('a save expected');
    expect(save.game.world.labor?.ants.some((ant) => ant.region >= REGION_PLANT)).toBe(true);
    expect(save.game.world.aphids?.[0]?.known).toBe(true);
    const secondClock = new FakeClock();
    secondClock.wall = clock.wall;
    const second = boot(
      { seed: 999, resume: { game: save.game, copy: 0, problems: [], loadMs: 0 } },
      secondClock,
    );
    const tick = (game: GameContainer) => game.port.query({ type: 'Time' }).tick;
    const lockstep = () => {
      while (tick(first.game) < tick(second.game)) first.frames.frame();
      while (tick(second.game) < tick(first.game)) second.frames.frame();
    };
    lockstep();
    for (let i = 0; i < 60; i++) {
      first.frames.frames(FPS);
      second.frames.frames(FPS);
      lockstep();
      expect(second.game.port.query({ type: 'StateHash' })).toBe(
        first.game.port.query({ type: 'StateHash' }),
      );
    }
  });
});
