import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { BIG_FOREST } from '@content/blueprints/bigForest';
import type { SaveGame } from '@domain/sim/SaveGame';
import { ForestRegions } from '@domain/world/ForestRegions';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/** The player explores the 20 m forest (M8-28, ADR-0180): the whole game, headless. */
const FPS = 60;
const MINUTE = 60 * FPS;
/** Farther than any scout of this colony goes, where nobody has been. */
const GOAL = { x: 4_200, z: -2_600 } as const;

function boot() {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 7, phase: 'established', debug: true, workers: 60, difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  frames.frames(2 * FPS);
  const rejected: string[] = [];
  game.port.on('CommandRejected', (event) => rejected.push(event.reason));
  return { game, frames, clock, rejected };
}

const saveOf = (game: GameContainer): SaveGame => (game.port as LocalSimulationPort).save();
const explored = (game: GameContainer) =>
  new ForestRegions(BIG_FOREST, saveOf(game).world.sight?.far ?? '');

/** How many ants are within `mm` of the goal. */
function antsAt(game: GameContainer, mm: number): number {
  const { agents, moves } = game.work.labor;
  const at = new Float32Array(3);
  let count = 0;
  for (let i = 0; i < agents.count; i++) {
    moves.position(i, at, 0);
    if (Math.hypot((at[0] ?? 0) - GOAL.x, (at[2] ?? 0) - GOAL.z) <= mm) count++;
  }
  return count;
}

/** Runs until the region at the goal is known, `minutes` at most; the minutes it took. */
function untilKnown(run: ReturnType<typeof boot>, minutes: number): number {
  for (let m = 1; m <= minutes; m++) {
    run.frames.frames(MINUTE);
    const regions = explored(run.game);
    if (regions.explored(regions.regionAt(GOAL.x, GOAL.z))) return m;
  }
  return Number.POSITIVE_INFINITY;
}

describe('exploring the 20 m forest by order (M8-28)', () => {
  it('a squad walks out into the unknown forest, sees the way there, and stays after a load', () => {
    const run = boot();
    const before = explored(run.game);
    expect(before.explored(before.regionAt(GOAL.x, GOAL.z))).toBe(false);
    run.game.port.send({ type: 'FormSquad', ...GOAL, foodId: null, count: 8 });
    expect(untilKnown(run, 30)).toBeLessThanOrEqual(30);
    expect(run.rejected).toEqual([]);
    run.frames.frames(3 * MINUTE);
    expect(antsAt(run.game, 60)).toBe(8);
    // The way there came to be known too, not only its end.
    expect(explored(run.game).count - before.count).toBeGreaterThan(5);

    const save = saveOf(run.game);
    const back = resumeAt(save, run.clock);
    expect(stateHash(back.game)).toBe(stateHash(run.game));
    back.frames.frames(MINUTE);
    expect(antsAt(back.game, 60)).toBe(8);
  }, 600_000);
});
