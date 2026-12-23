import { GameContainer } from '@app/GameContainer';
import type { SaveGame } from '@domain/sim/SaveGame';
import { yearDayOf } from '@domain/time/Season';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { MemoryRepository } from '../support/memorySaves';
import { resumeAt } from '../support/resumeGame';

/**
 * The aphids' eggs in the nest, end to end (M10-01): in the autumn the tenders carry them in,
 * live and away; in the spring they carry them back and the nymphs hatch on the plant.
 */
const FPS = 60;
const EGGS = 20;

async function saveOf(): Promise<{ save: SaveGame; clock: FakeClock }> {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const saves = new MemoryRepository();
  const game = new GameContainer(
    { seed: 7, phase: 'established', debug: true },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR, saves },
  );
  game.start();
  frames.frame(0);
  frames.frames(5);
  await game.saves?.saveNow();
  const save = saves.saved.at(-1);
  if (!save) throw new Error('a save expected');
  return { save: save.game, clock };
}

/** The same colony, its first plant known and left with eggs only, its tending on the board. */
function withEggs(save: SaveGame): SaveGame {
  const { aphids, labor } = save.world;
  if (!aphids || !labor) throw new Error('a garden expected');
  return {
    ...save,
    world: {
      ...save.world,
      labor: {
        ...labor,
        nextJobId: labor.nextJobId + 1,
        jobs: [
          ...labor.jobs,
          { id: labor.nextJobId, kind: 'tendAphids' as const, target: 0, slots: 0 },
        ],
      },
      aphids: aphids.map((herd) =>
        herd.plant === 0 ? { ...herd, count: 0, eggs: EGGS, known: true } : herd,
      ),
    },
  };
}

describe('the aphids’ eggs in the nest', { timeout: 120_000 }, () => {
  it('carries them in in the autumn, and back out in the spring', async () => {
    const { save, clock } = await saveOf();
    const { game, frames } = resumeAt(withEggs(save), clock);
    const herd = () => game.port.query({ type: 'Aphids' })?.colonies.find((c) => c.plant === 0);
    // The date first: in the summer the eggs would hatch at once.
    game.port.send({ type: 'DebugSetDate', dayOfYear: yearDayOf(10, 5) });
    frames.frames(2 * FPS);
    game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
    for (let s = 0; s < 20 * 60 && (herd()?.stored ?? 0) === 0; s++) frames.frames(FPS);
    expect(herd()?.stored ?? 0).toBeGreaterThan(0);
    game.debug?.away.controller.jump(24 * 60);
    frames.frame();
    frames.frames(FPS);
    expect(herd()).toMatchObject({ eggs: 0, stored: EGGS });
    game.port.send({ type: 'DebugSetDate', dayOfYear: yearDayOf(4, 25) });
    frames.frames(FPS);
    game.debug?.away.controller.jump(24 * 60);
    frames.frame();
    frames.frames(FPS);
    expect(herd()?.stored).toBe(0);
    expect(herd()?.count ?? 0).toBeGreaterThan(EGGS * 0.5);
  });
});
