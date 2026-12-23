import { GameContainer, type GameOptions } from '@app/GameContainer';
import type {
  LoadResult,
  SaveRepository,
  SaveWriteReport,
} from '@application/ports/SaveRepository';
import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import type { EpochMs } from '@domain/core/units';
import { TASK_CLEAN, TASK_HAUL, TASK_SCOUT, TASK_SEARCH, TASK_TEND } from '@domain/labor/AntAgents';
import type { SaveGame } from '@domain/sim/SaveGame';
import { REGION_SURFACE } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { assignSplit, outsideSplit } from '../support/shares';

/**
 * The player's directives, end to end (M1-08, ADR-0026): the whole game, headless. The split
 * of the outside work moves the ants between hauling and tending; an avoid mark keeps them
 * from the food and the aphids in it, and off the ground it covers; a gather mark draws the
 * scouts.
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
const MINUTE = 60 * FPS;
const STRIDE = 10;
const CELL_MM = 5;
/** The longest of these runs plays an hour and a half of the garden, three times over. */
const SLOW_MS = 120_000;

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

/** Drops a piece of food near the entrance; returns it once it lies in the garden. */
function drop(game: GameContainer, frames: ManualFrames, kind: 'apple' | 'biscuit') {
  const before = new Set(game.port.query({ type: 'Food' })?.items.map((item) => item.id));
  game.port.send({ type: 'DebugDropFood', kind });
  game.port.send({ type: 'DebugSeeGarden' });
  frames.frames(2);
  const item = game.port.query({ type: 'Food' })?.items.find((it) => !before.has(it.id));
  if (!item) throw new Error('the food was dropped');
  return item;
}

/** Average haulers and tenders over minutes 15–40, with food dropped every five minutes. */
function workMix(forage: number) {
  const { game, frames } = boot();
  assignSplit(game.port, outsideSplit(forage, 100 - forage, 0));
  const { agents } = game.work.labor;
  let haul = 0;
  let tend = 0;
  let samples = 0;
  for (let m = 0; m < 40; m++) {
    if (m % 5 === 0) drop(game, frames, m % 10 === 0 ? 'apple' : 'biscuit');
    for (let k = 0; k < 6; k++) {
      frames.frames(10 * FPS);
      if (m < 15) continue;
      haul += agents.countTask(TASK_HAUL);
      tend += agents.countTask(TASK_TEND);
      samples++;
    }
  }
  expect(game.port.query({ type: 'Aphids' })?.colonies[0]?.known).toBe(true);
  return { haul: haul / samples, tend: tend / samples };
}

describe('the player’s directives', () => {
  it(
    'moves the outside work with its split',
    () => {
      const foraging = workMix(100);
      const even = workMix(50);
      const tending = workMix(10);
      // 100% gathering: the few ants outside haul, and nobody tends; 10%: most tend, but the
      // small share still gets an ant of its own (fix of the labor panel).
      expect(foraging.haul).toBeGreaterThan(even.haul);
      expect(even.haul).toBeGreaterThan(tending.haul);
      expect(tending.haul).toBeGreaterThan(0);
      // The share that tends, not the count: about two tend at 50% and at 10% alike, more or
      // fewer by the seed (M9: 1.5–2.0 and 1.9–2.1 over five seeds).
      const share = ({ haul, tend }: typeof even) => tend / (haul + tend);
      expect(share(tending)).toBeGreaterThan(share(even));
      expect(share(even)).toBeGreaterThan(share(foraging));
      // Only a scout climbing up with the news of aphids counts (M7-02c2: patrols lead past
      // the plants); nobody is sent to tend.
      expect(foraging.tend).toBeLessThan(0.5);
    },
    SLOW_MS,
  );

  it(
    'takes no job inside an avoid mark, and walks round it',
    () => {
      const { game, frames } = boot();
      const { agents, moves, jobs } = game.work.labor;
      const { x: ex, z: ez } = game.world.ground.blueprint.entrance;
      // The avoided apple, and a biscuit to haul meanwhile.
      let apple = drop(game, frames, 'apple');
      for (let k = 0; k < 6 && Math.hypot(apple.x - ex, apple.z - ez) < 70; k++) {
        apple = drop(game, frames, 'apple');
      }
      const biscuit = drop(game, frames, 'biscuit');
      const plant = game.world.ground.blueprint.plants[0];
      if (!plant) throw new Error('the garden has a plant');
      const avoid = [
        { x: apple.x, z: apple.z, radiusMm: 25 },
        { x: plant.x, z: plant.z, radiusMm: 30 },
      ];
      for (const mark of avoid) {
        game.port.send({ type: 'MarkSurface', kind: 'avoid', ...mark });
      }
      const rejected: string[] = [];
      game.port.on('CommandRejected', (event) => rejected.push(event.reason));
      frames.frames(2);
      expect(rejected).toEqual([]);
      expect(game.port.query({ type: 'Marks' })?.marks).toHaveLength(2);

      const pos = new Float32Array(3);
      let inside = 0;
      for (let i = 0; i < (40 * MINUTE) / STRIDE; i++) {
        frames.frames(STRIDE);
        for (const job of jobs.jobs) {
          expect(job.kind === 'haul' && job.target === apple.id).toBe(false);
          expect(job.kind).not.toBe('tendAphids');
        }
        for (let a = 0; a < agents.count; a++) {
          const task = agents.task[a];
          if (task === TASK_HAUL) expect(agents.item[a]).not.toBe(apple.id);
          if (task === TASK_TEND) expect(agents.job[a]).toBe(-1);
          if (moves.region[a] !== REGION_SURFACE) continue;
          moves.position(a, pos, 0);
          for (const mark of avoid) {
            const d = Math.hypot((pos[0] ?? 0) - mark.x, (pos[2] ?? 0) - mark.z);
            if (d < mark.radiusMm - CELL_MM) inside++;
          }
        }
      }
      expect(inside).toBe(0);
      const food = game.port.query({ type: 'Food' })?.items;
      // The apple lies untouched; the biscuit was hauled in.
      expect(food?.find((item) => item.id === apple.id)?.left ?? 1).toBe(1);
      expect(food?.find((item) => item.id === biscuit.id)?.left ?? 0).toBeLessThan(1);
      expect(game.port.query({ type: 'Labor' })?.trips.haul.count).toBeGreaterThan(0);
    },
    SLOW_MS,
  );

  it(
    'turns the ants round a mark between the entrance and the food',
    () => {
      const { game, frames } = boot({ seed: 42 });
      const { moves } = game.work.labor;
      const { x: ex, z: ez } = game.world.ground.blueprint.entrance;
      let food = drop(game, frames, 'biscuit');
      for (let k = 0; k < 8 && Math.hypot(food.x - ex, food.z - ez) < 120; k++) {
        food = drop(game, frames, 'biscuit');
      }
      const distance = Math.hypot(food.x - ex, food.z - ez);
      expect(distance).toBeGreaterThanOrEqual(120);
      // Half way, as far from the entrance as a mark may come.
      const radiusMm = 18;
      const along = DIRECTIVES_BALANCE.marks.entranceClearMm + radiusMm + 1;
      const mark = {
        x: ex + ((food.x - ex) / distance) * along,
        z: ez + ((food.z - ez) / distance) * along,
        radiusMm,
      };
      game.port.send({ type: 'MarkSurface', kind: 'avoid', ...mark });
      frames.frames(2);
      expect(game.port.query({ type: 'Marks' })?.marks).toHaveLength(1);
      const pos = new Float32Array(3);
      let inside = 0;
      for (let i = 0; i < (40 * MINUTE) / STRIDE; i++) {
        frames.frames(STRIDE);
        for (let a = 0; a < moves.count; a++) {
          if (moves.region[a] !== REGION_SURFACE) continue;
          moves.position(a, pos, 0);
          if (Math.hypot((pos[0] ?? 0) - mark.x, (pos[2] ?? 0) - mark.z) < radiusMm - CELL_MM) {
            inside++;
          }
        }
      }
      expect(inside).toBe(0);
      expect(game.port.query({ type: 'Labor' })?.trips.haul.count).toBeGreaterThan(0);
    },
    SLOW_MS,
  );

  it(
    'sends the scouts and the searchers to a gather mark',
    () => {
      const visits = (marked: boolean) => {
        const { game, frames } = boot({ seed: 3 });
        const mark = { x: -150, z: -100, radiusMm: 40 };
        if (marked) game.port.send({ type: 'MarkSurface', kind: 'gather', ...mark });
        const { agents, moves } = game.work.labor;
        const pos = new Float32Array(3);
        let n = 0;
        for (let i = 0; i < (20 * MINUTE) / STRIDE; i++) {
          frames.frames(STRIDE);
          for (let a = 0; a < agents.count; a++) {
            // The idle gatherers search a gather mark too (PR #110): both count.
            const looking = agents.task[a] === TASK_SCOUT || agents.task[a] === TASK_SEARCH;
            if (!looking || moves.region[a] !== REGION_SURFACE) continue;
            moves.position(a, pos, 0);
            if (Math.hypot((pos[0] ?? 0) - mark.x, (pos[2] ?? 0) - mark.z) < mark.radiusMm) n++;
          }
        }
        return n;
      };
      const marked = visits(true);
      expect(marked).toBeGreaterThan(0);
      expect(marked).toBeGreaterThan(2 * visits(false));
    },
    SLOW_MS,
  );

  it(
    'sends the idle gatherers to a gather mark beyond their ground near the nest',
    () => {
      const visits = (marked: boolean) => {
        const { game, frames } = boot({ seed: 3 });
        const mark = { x: -150, z: -100, radiusMm: 40 };
        if (marked) game.port.send({ type: 'MarkSurface', kind: 'gather', ...mark });
        const { agents, moves } = game.work.labor;
        const pos = new Float32Array(3);
        let n = 0;
        for (let i = 0; i < (20 * MINUTE) / STRIDE; i++) {
          frames.frames(STRIDE);
          for (let a = 0; a < agents.count; a++) {
            if (agents.task[a] !== TASK_SEARCH || moves.region[a] !== REGION_SURFACE) continue;
            moves.position(a, pos, 0);
            if (Math.hypot((pos[0] ?? 0) - mark.x, (pos[2] ?? 0) - mark.z) < mark.radiusMm) n++;
          }
        }
        return n;
      };
      expect(visits(false)).toBe(0);
      expect(visits(true)).toBeGreaterThan(0);
    },
    SLOW_MS,
  );

  it(
    'goes on after a load exactly as if it had never stopped, marks and split too',
    async () => {
      const clock = new FakeClock();
      const first = boot({ seed: 7 }, clock);
      assignSplit(first.game.port, outsideSplit(70, 30, 0));
      first.game.port.send({ type: 'MarkSurface', kind: 'avoid', x: -60, z: 120, radiusMm: 30 });
      first.game.port.send({ type: 'MarkSurface', kind: 'gather', x: 120, z: -20, radiusMm: 40 });
      first.frames.frames(14 * MINUTE);
      await first.game.saves?.saveNow();
      const save = first.saves.saved.at(-1);
      if (!save) throw new Error('a save expected');
      expect(save.game.directives?.crew).toEqual(
        first.game.port.query({ type: 'Directives' })?.shares,
      );
      expect(save.game.directives?.workShares).not.toEqual(DIRECTIVES_BALANCE.defaultShares);
      expect(save.game.world.marks?.marks.map((m) => m.kind)).toEqual(['avoid', 'gather']);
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
      for (let i = 0; i < 90; i++) {
        // Half way, the same directives change in both: the ways are laid afresh in each.
        if (i === 45) {
          for (const { game } of [first, second]) {
            game.port.send({ type: 'ClearMark', markId: 1 });
            assignSplit(game.port, outsideSplit(20, 80, 0));
          }
        }
        first.frames.frames(FPS);
        second.frames.frames(FPS);
        lockstep();
        expect(second.game.port.query({ type: 'StateHash' })).toBe(
          first.game.port.query({ type: 'StateHash' }),
        );
      }
      expect(second.game.port.query({ type: 'Marks' })?.marks.map((m) => m.id)).toEqual([2]);
    },
    SLOW_MS,
  );

  it(
    'sends the reserve out while a store is urgent, the player’s split kept (M2-07f)',
    () => {
      const { game, frames } = boot({ workers: 40 });
      const { agents } = game.work.labor;
      const out = () =>
        agents.countTask(TASK_HAUL) +
        agents.countTask(TASK_TEND) +
        agents.countTask(TASK_CLEAN) +
        agents.countTask(TASK_SCOUT) +
        agents.countTask(TASK_SEARCH);
      const directives = () => game.port.query({ type: 'Directives' });
      frames.frames(MINUTE);
      const calm = out();
      expect(directives()?.help).toBeNull();
      const split = directives()?.shares;
      game.port.send({ type: 'DebugEmptyStores' });
      for (let s = 0; s < 120 && directives()?.help !== 'forage'; s++) frames.frames(FPS);
      expect(directives()?.help).toBe('forage');
      frames.frames(MINUTE);
      // 40 workers: 14 go out by the split, and the reserve's 12 with them.
      expect(out()).toBeGreaterThan(calm + 6);
      expect(directives()?.shares).toEqual(split);
    },
    SLOW_MS,
  );

  it(
    'stretches the stores while the reserve rests, and not while it helps (M2-07g)',
    () => {
      const { game, frames } = boot();
      const daysLeft = () => game.port.query({ type: 'Needs' })?.sugar.bioDaysLeft ?? 0;
      const rest = {
        forage: 10,
        tend: 5,
        clean: 5,
        dig: 0,
        scout: 5,
        nurse: 15,
        guard: 0,
        reserve: 60,
      };
      const none = {
        forage: 30,
        tend: 20,
        clean: 10,
        dig: 0,
        scout: 5,
        nurse: 35,
        guard: 0,
        reserve: 0,
      };
      assignSplit(game.port, none);
      frames.frames(2 * FPS);
      const working = daysLeft();
      assignSplit(game.port, rest);
      frames.frames(2 * FPS);
      expect(game.port.query({ type: 'Directives' })?.help).toBeNull();
      // 7 of 12 workers rest at 40% of a worker's food: the colony eats about a sixth less (the
      // queen and the nest's young, M2-09, eat as before).
      expect(daysLeft()).toBeGreaterThan(working * 1.12);
      const restingUse = game.port.query({ type: 'Needs' })?.sugar.dailyMg ?? 0;
      // An urgent store sends them out: they eat as workers again.
      game.port.send({ type: 'DebugEmptyStores' });
      const directives = () => game.port.query({ type: 'Directives' });
      for (let s = 0; s < 120 && directives()?.help !== 'forage'; s++) frames.frames(FPS);
      expect(directives()?.help).toBe('forage');
      // The rules count the resting at the next step's start.
      frames.frames(FPS);
      expect(game.port.query({ type: 'Needs' })?.sugar.dailyMg).toBeGreaterThan(restingUse * 1.12);
    },
    SLOW_MS,
  );
});
