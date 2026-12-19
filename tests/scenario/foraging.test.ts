import { GameContainer, type GameOptions } from '@app/GameContainer';
import type {
  LoadResult,
  SaveRepository,
  SaveWriteReport,
} from '@application/ports/SaveRepository';
import type { LaborInfo } from '@application/SimulationPort';
import type { EpochMs } from '@domain/core/units';
import type { SaveGame } from '@domain/sim/SaveGame';
import type { FoodKind } from '@domain/world/FoodItem';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { assignSplit, outsideSplit } from '../support/shares';

/**
 * The colony's work, end to end (M1-06, ADR-0024): the whole game, headless, with food the
 * debug panel drops near the entrance.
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

/** Frames per second of play; ten-frame strides keep the checks cheap. */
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

function drop(game: GameContainer, ...kinds: FoodKind[]): void {
  for (const kind of kinds) game.port.send({ type: 'DebugDropFood', kind });
}

/** Trips that brought food home: hauled, or honeydew from the dandelion's aphids (M1-07). */
const tripsHome = (labor: LaborInfo | null) =>
  (labor?.trips.haul.count ?? 0) + (labor?.trips.tendAphids.count ?? 0);

const stored = (game: GameContainer) => {
  const needs = game.port.query({ type: 'Needs' });
  return (needs?.sugar.storeMg ?? 0) + (needs?.protein.storeMg ?? 0);
};

describe('foraging', () => {
  it('finds the food, swarms it, cuts it up and carries it all in', () => {
    const { game, frames } = boot();
    const seen: string[] = [];
    game.port.on('FoodFound', (e) => seen.push(`found ${e.kind}`));
    game.port.on('FoodEaten', (e) => seen.push(`eaten ${e.kind}`));
    const { agents } = game.work.labor;
    // Cleaning off, as before M1-10: of the three workers out besides the scout, two may
    // forage. With its default fifth, cleaning would keep one of them for itself (ADR-0028).
    assignSplit(game.port, outsideSplit(50, 50, 0));
    drop(game, 'biscuit');
    game.port.send({ type: 'DebugSeeGarden' });
    frames.frame();
    const crumb = game.port.query({ type: 'Food' })?.items[0]?.id;
    expect(crumb).toBeDefined();
    const carriers = new Set<number>();
    for (let second = 0; second < 15 * 60 && !seen.includes('eaten biscuit'); second++) {
      for (let f = 0; f < FPS; f += STRIDE) {
        frames.frames(STRIDE);
        for (let a = 0; a < agents.count; a++) {
          if (agents.item[a] === crumb && agents.carryKind[a] !== 0) carriers.add(a);
        }
      }
    }
    expect(seen).toEqual(['found biscuit', 'eaten biscuit']);
    // The scout brought others; a crumb of 3 mg took three trips or more.
    expect(carriers.size).toBeGreaterThan(1);
    // The last bites still go home (the aphids' tenders keep coming and going meanwhile).
    const carryingCrumb = () => {
      for (let a = 0; a < agents.count; a++) {
        if (agents.item[a] === crumb && agents.carriedMg(a) > 0) return true;
      }
      return false;
    };
    for (let s = 0; s < 5 * 60 && carryingCrumb(); s++) frames.frames(FPS);
    expect(carryingCrumb()).toBe(false);
    const labor = game.port.query({ type: 'Labor' });
    expect(labor?.trips.haul.count).toBeGreaterThanOrEqual(3);
    expect(labor?.trips.haul.meanMs).toBeGreaterThan(0);
    expect(game.port.query({ type: 'Food' })?.items).toHaveLength(0);
  });

  it('fills the stores only with food that reached the nest', () => {
    const { game, frames } = boot();
    drop(game, 'biscuit', 'insect', 'honeydew');
    let before = stored(game);
    let trips = 0;
    let rises = 0;
    let carriedBeforeRise = false;
    for (let i = 0; i < (10 * 60 * FPS) / STRIDE; i++) {
      frames.frames(STRIDE);
      const now = stored(game);
      const labor = game.port.query({ type: 'Labor' });
      if (now > before + 1e-9) {
        // Every rise comes with a trip home.
        expect(tripsHome(labor)).toBeGreaterThan(trips);
        rises++;
      }
      if ((labor?.carrying ?? 0) > 0 && rises === 0) carriedBeforeRise = true;
      trips = tripsHome(labor);
      before = now;
    }
    expect(carriedBeforeRise).toBe(true);
    expect(rises).toBeGreaterThan(3);
  });

  it('never sends more ants to a job than it has places', () => {
    const { game, frames } = boot();
    const { agents, jobs } = game.work.labor;
    drop(game, 'biscuit', 'seeds', 'insect', 'apple');
    let checked = 0;
    for (let i = 0; i < (8 * 60 * FPS) / STRIDE; i++) {
      frames.frames(STRIDE);
      for (const job of jobs.jobs) {
        let on = 0;
        for (let a = 0; a < agents.count; a++) if (agents.job[a] === job.id) on++;
        expect(on).toBe(job.taken);
        expect(on).toBeLessThanOrEqual(job.slots);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(100);
  });

  it('goes on after a load exactly as if it had never stopped', async () => {
    const clock = new FakeClock();
    const first = boot({ seed: 11 }, clock);
    drop(first.game, 'apple', 'biscuit');
    first.frames.frames(150 * FPS);
    // Saved mid-trip, once an ant carries food home (some patrols lead far, M7-02c2).
    const { agents } = first.game.work.labor;
    const loaded = () => {
      for (let a = 0; a < agents.count; a++) if ((agents.carryKind[a] ?? 0) !== 0) return true;
      return false;
    };
    for (let s = 0; s < 600 && !loaded(); s++) first.frames.frames(FPS);
    await first.game.saves?.saveNow();
    const save = first.saves.saved.at(-1);
    if (!save) throw new Error('a save expected');
    // Saved mid-trip: some ants carry food home.
    expect(save.game.world.labor?.ants.some((ant) => ant.load !== null)).toBe(true);
    const secondClock = new FakeClock();
    secondClock.wall = clock.wall;
    const second = boot(
      { seed: 999, resume: { game: save.game, copy: 0, problems: [], loadMs: 0 } },
      secondClock,
    );
    // Both at the same step, then in lockstep.
    const tick = (game: GameContainer) => game.port.query({ type: 'Time' }).tick;
    while (tick(first.game) < tick(second.game)) first.frames.frame();
    while (tick(second.game) < tick(first.game)) second.frames.frame();
    for (let i = 0; i < 60; i++) {
      first.frames.frames(FPS);
      second.frames.frames(FPS);
      while (tick(first.game) < tick(second.game)) first.frames.frame();
      while (tick(second.game) < tick(first.game)) second.frames.frame();
      expect(second.game.port.query({ type: 'StateHash' })).toBe(
        first.game.port.query({ type: 'StateHash' }),
      );
    }
  });
});
