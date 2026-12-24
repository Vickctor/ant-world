import { GameContainer } from '@app/GameContainer';
import { STATE_MOVING, STEP_SETTLE } from '@domain/labor/AntAgents';
import { REGION_NEST } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';

const FPS = 60;

/** The nest of a colony of `workers` after a few minutes: who walks, who settled, how packed. */
function nestOf(workers: number) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 5, phase: 'established', debug: true, workers, difficulty: 'normal', nest: 'ready' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  frames.frames(3 * 60 * FPS);
  const { agents, moves } = game.work.labor;
  const crowd = new Map<number, number>();
  let [inside, walking, settled] = [0, 0, 0];
  for (let i = 0; i < agents.count; i++) {
    if (moves.region[i] !== REGION_NEST) continue;
    inside++;
    if (agents.state[i] === STATE_MOVING) walking++;
    if (agents.step[i] !== STEP_SETTLE) continue;
    settled++;
    const cell = moves.cell[i] ?? -1;
    crowd.set(cell, (crowd.get(cell) ?? 0) + 1);
  }
  return { inside, walking, settled, fullest: Math.max(0, ...crowd.values()) };
}

describe('a big colony at rest (M8-05)', () => {
  it('stands about in its chambers, spread out, while the busy ones walk', () => {
    const { inside, walking, settled, fullest } = nestOf(600);
    expect(settled).toBeGreaterThan(inside / 3);
    expect(walking).toBeLessThan(inside / 2);
    expect(fullest).toBeLessThanOrEqual(8);
  });

  it('leaves a small one strolling as it did', () => {
    expect(nestOf(100).settled).toBe(0);
  });
});
