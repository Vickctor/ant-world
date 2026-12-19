import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { BIG_FOREST } from '@content/blueprints/bigForest';
import type { SaveGame } from '@domain/sim/SaveGame';
import { ForestRegions } from '@domain/world/ForestRegions';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt } from '../support/resumeGame';

/** Scouts out in the 20 m forest (M7-02c2, ADR-0096): the whole game, headless. */
const FPS = 60;
const MINUTE = 60 * FPS;

function boot(workers: number, scouts: number) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const game = new GameContainer(
    { seed: 11, phase: 'established', debug: true, workers, difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR },
  );
  game.start();
  frames.frame(0);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  frames.frames(2 * FPS);
  game.port.send({ type: 'AssignWorkers', kind: 'scout', count: scouts });
  frames.frames(2);
  return { game, frames, clock };
}

const saveOf = (game: GameContainer): SaveGame => (game.port as LocalSimulationPort).save();
const explored = (save: SaveGame) => new ForestRegions(BIG_FOREST, save.world.sight?.far ?? '');

describe('scouting the 20 m forest (M7-02c2)', () => {
  it('a big colony’s scouts walk out of the 2 m forest and come home; the save keeps where', () => {
    const run = boot(300, 40);
    run.frames.frames(40 * MINUTE);
    const save = saveOf(run.game);
    const regions = explored(save);
    expect(regions.count).toBeGreaterThan(3);
    // Back from a load, the colony knows the same regions.
    const back = resumeAt(save, run.clock);
    expect(explored(saveOf(back.game)).pack()).toBe(regions.pack());
  }, 600_000);

  it('a young colony’s scouts keep near: not farther than their reach', () => {
    const run = boot(12, 4);
    run.frames.frames(40 * MINUTE);
    const regions = explored(saveOf(run.game));
    const middle = new Float64Array(2);
    for (let k = 0; k < regions.side * regions.side; k++) {
      if (regions.isInner(k) || !regions.explored(k)) continue;
      regions.middle(k, middle);
      // 1.5 m reach, plus half a region's diagonal and a step past a waypoint.
      expect(Math.hypot(middle[0] ?? 0, middle[1] ?? 0)).toBeLessThan(1_500 + 360 + 200);
    }
  }, 600_000);
});
