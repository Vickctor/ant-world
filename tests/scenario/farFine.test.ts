import { GameContainer } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import { NAVIGATION } from '@content/balance/navigation';
import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import type { SaveGame } from '@domain/sim/SaveGame';
import { REGION_PLANT } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { MemoryRepository } from '../support/memorySaves';
import { resumeAt, stateHash } from '../support/resumeGame';

/** The 20 m forest's fine grids where the ants walk (M7-02c2c2): the whole game, headless. */
const FPS = 60;
const MINUTE = 60 * FPS;

const saveOf = (game: GameContainer): SaveGame => (game.port as LocalSimulationPort).save();
const lent = (save: SaveGame) => (save.world.labor?.fine ?? []).filter((s) => s.region >= 0);
/** The 20 m forest's coarse grid: after the garden, the nest and the plants. */
const FAR_REGION = REGION_PLANT + GARDEN_PATCH.plants.length;

describe('fine grids in the 20 m forest (M7-02c2c2)', () => {
  it('scouts walk the fine grid out there, regions are let go, and a load goes on alike', async () => {
    const clock = new FakeClock();
    const frames = new ManualFrames(clock);
    const saves = new MemoryRepository();
    const game = new GameContainer(
      { seed: 11, phase: 'established', debug: true, workers: 300, difficulty: 'normal' },
      { wallClock: clock, frames, calendar: DAYTIME_CALENDAR, saves },
    );
    game.start();
    frames.frame(0);
    game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
    frames.frames(2 * FPS);
    game.port.send({ type: 'AssignWorkers', kind: 'scout', count: 40 });
    const onFine = (save: SaveGame) =>
      (save.world.labor?.ants ?? []).some((a) => a.region > FAR_REGION);
    for (let m = 0; m < 40 && !onFine(saveOf(game)); m++) frames.frames(MINUTE);
    await game.saves?.saveNow();
    const save = saves.saved.at(-1)?.game;
    if (!save) throw new Error('a save expected');
    expect(onFine(save)).toBe(true);
    expect(save.world.labor?.fine.length).toBe(NAVIGATION.fineForest.slots);
    // No region is held twice.
    const held = lent(save).map((s) => s.region);
    expect(held.length).toBeGreaterThan(0);
    expect(new Set(held).size).toBe(held.length);
    // Loaded and driven frame by frame alongside: the same state, step for step.
    const second = resumeAt(save, clock);
    expect(stateHash(second.game)).toBe(stateHash(game));
    for (let i = 0; i < 30 * FPS; i++) {
      frames.frame();
      second.frames.frame();
      if (i % 30 === 0) expect(stateHash(second.game)).toBe(stateHash(game));
    }
    // Called home, the scouts leave the forest, and its regions are let go after 5 minutes.
    game.port.send({ type: 'AssignWorkers', kind: 'scout', count: 0 });
    frames.frames(20 * MINUTE);
    expect(lent(saveOf(game)).length).toBeLessThan(held.length);
  }, 600_000);
});
