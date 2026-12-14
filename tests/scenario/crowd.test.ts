import { GameContainer, type GameOptions } from '@app/GameContainer';
import type {
  LoadResult,
  SaveRepository,
  SaveWriteReport,
} from '@application/ports/SaveRepository';
import { NAVIGATION } from '@content/balance/navigation';
import type { EpochMs } from '@domain/core/units';
import { STATE_MOVING } from '@domain/labor/AntAgents';
import type { SaveGame } from '@domain/sim/SaveGame';
import type { FoodKind } from '@domain/world/FoodItem';
import { REGION_SURFACE } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';

/**
 * A crowd, end to end (M1-11, ADR-0029): a new game with 300 workers, headless, for ten
 * minutes of food coming and going. The ants share the cells (two to a cell at most), step
 * aside and keep right, and a blocked one pushes through on its turn: nobody stays stuck, at
 * the entrance either.
 */
class MemoryRepository implements SaveRepository {
  load(): Promise<LoadResult> {
    return Promise.resolve({ kind: 'empty' });
  }

  save(_game: SaveGame, _savedAt: EpochMs): Promise<SaveWriteReport> {
    return Promise.resolve({ bytes: 1 });
  }
}

const FPS = 60;
const WORKERS = 300;
const MINUTES = 10;
/** An ant that means to walk but stays within this much (mm) of one spot… */
const SPOT_MM = 5;
/** …for this long (s) is stuck. Waiting for room lasts the patience window at most. */
const STUCK_S = 20;
const SLOW_MS = 600_000;
/** Food to draw the crowd out through the entrance and back, a piece every minute. */
const DROPS: readonly FoodKind[] = ['insect', 'biscuit', 'seeds', 'apple', 'insect'];

function boot(options: Partial<GameOptions> = {}) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 11, phase: 'established', debug: true, ...options },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR, saves: new MemoryRepository() },
  );
  game.start();
  frames.frame(0);
  frames.frames(5);
  // Fair weather throughout, once the climate has run (a second in): nobody shelters.
  frames.frames(2 * FPS);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  frames.frames(1);
  return { game, frames };
}

describe('a crowd of 300 (M1-11)', () => {
  it(
    'keeps 300 ants walking for ten minutes: none stays stuck',
    () => {
      const { game, frames } = boot({ workers: WORKERS });
      const { agents, moves } = game.work.labor;
      expect(agents.count).toBe(WORKERS + 1);
      const n = agents.count;
      const spot = new Float32Array(n * 3);
      const here = new Float32Array(3);
      const stuckFor = new Int32Array(n);
      let longest = 0;
      let mostOutside = 0;
      let arrivals = 0;
      game.port.on('FoodEaten', () => arrivals++);
      for (let s = 0; s < MINUTES * 60; s++) {
        if (s % 60 === 0) {
          const kind = DROPS[(s / 60) % DROPS.length] ?? 'insect';
          game.port.send({ type: 'DebugDropFood', kind });
        }
        frames.frames(FPS);
        let outside = 0;
        for (let i = 0; i < n; i++) {
          moves.position(i, here, 0);
          if (moves.region[i] === REGION_SURFACE) outside++;
          const o = i * 3;
          const away = Math.hypot(
            (here[0] ?? 0) - (spot[o] ?? 0),
            (here[1] ?? 0) - (spot[o + 1] ?? 0),
            (here[2] ?? 0) - (spot[o + 2] ?? 0),
          );
          if (agents.state[i] !== STATE_MOVING || away > SPOT_MM) {
            stuckFor[i] = 0;
            spot.set(here, o);
          } else {
            stuckFor[i] = (stuckFor[i] ?? 0) + 1;
            longest = Math.max(longest, stuckFor[i] ?? 0);
          }
        }
        mostOutside = Math.max(mostOutside, outside);
      }
      // A crowd went out through the entrance and back, and food came in.
      expect(mostOutside).toBeGreaterThan(30);
      expect(arrivals).toBeGreaterThan(0);
      expect(game.port.query({ type: 'Labor' })?.trips.haul.count ?? 0).toBeGreaterThan(20);
      expect(longest).toBeLessThan(STUCK_S);
      game.dispose();
    },
    SLOW_MS,
  );

  it('never has more than a cell’s room on a cell for long', () => {
    // Pushing through may put a third on a cell for a moment; it moves on at once.
    const { game, frames } = boot({ workers: 150 });
    const { moves } = game.work.labor;
    frames.frames(30 * FPS);
    const counts = new Map<number, number>();
    for (let i = 0; i < moves.count; i++) {
      const cell = (moves.target[i] ?? -1) >= 0 ? moves.target[i] : moves.cell[i];
      const key = (moves.region[i] ?? 0) * 1e7 + (cell ?? 0);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    let over = 0;
    for (const count of counts.values()) {
      if (count > NAVIGATION.crowd.cellCapacity) over += count - NAVIGATION.crowd.cellCapacity;
    }
    // Resting ants on a chamber's goal spots may share them; walkers keep the room.
    expect(over).toBeLessThan(moves.count / 10);
    game.dispose();
  });
});
