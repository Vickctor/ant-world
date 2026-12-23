import { GameContainer } from '@app/GameContainer';
import { TASK_TEND } from '@domain/labor/AntAgents';
import type { SaveGame } from '@domain/sim/SaveGame';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { MemoryRepository } from '../support/memorySaves';
import { resumeAt } from '../support/resumeGame';

/**
 * Eating aphids, end to end (M5-02h, ADR-0102): the sugar stores full, the protein empty. Only
 * when the player lets them do the tenders go out, and they bring the surplus above 40 aphids
 * home as protein, never the rest.
 */
const FPS = 60;
const HOUR = 60 * 60 * FPS;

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

/** The same colony, its first plant full of known aphids, sugar to spare and no protein. */
function hungry(save: SaveGame, eatAphids: boolean): SaveGame {
  const { colony, aphids, labor } = save.world;
  if (!colony?.stores || !aphids || !labor || !save.directives)
    throw new Error('a colony expected');
  return {
    ...save,
    directives: { ...save.directives, aphidEating: eatAphids ? [0] : [] },
    world: {
      ...save.world,
      colony: { ...colony, stores: { ...colony.stores, sugar: 5000, protein: 0 } },
      // The scout's news of them: their tending is on the board.
      labor: {
        ...labor,
        nextJobId: labor.nextJobId + 1,
        jobs: [
          ...labor.jobs,
          { id: labor.nextJobId, kind: 'tendAphids' as const, target: 0, slots: 0 },
        ],
      },
      aphids: aphids.map((herd) =>
        herd.plant === 0 ? { ...herd, count: 60, known: true } : { ...herd, known: false },
      ),
    },
  };
}

function run(save: SaveGame, clock: FakeClock, hours: number) {
  const { game, frames } = resumeAt(save, clock);
  const { agents } = game.work.labor;
  let tended = 0;
  let least = 60;
  let protein = 0;
  for (let s = 0; s < (hours * HOUR) / FPS; s++) {
    frames.frames(FPS);
    tended = Math.max(tended, agents.countTask(TASK_TEND));
    const herd = game.port.query({ type: 'Aphids' })?.colonies.find((c) => c.plant === 0);
    least = Math.min(least, herd?.count ?? 60);
    protein = Math.max(protein, game.port.query({ type: 'Needs' })?.protein.storeMg ?? 0);
  }
  return { tended, least, protein };
}

// Hours of live play: slow on a busy machine.
describe('eating aphids', { timeout: 120_000 }, () => {
  it('sends no tender out while the sugar is full and the player says no', async () => {
    const { save, clock } = await saveOf();
    const { tended, least } = run(hungry(save, false), clock, 1);
    expect(tended).toBe(0);
    expect(least).toBeGreaterThanOrEqual(59);
  });

  it('brings the surplus home as protein when the player lets them, keeping 30 while the sugar is plentiful', async () => {
    const { save, clock } = await saveOf();
    const { tended, least, protein } = run(hungry(save, true), clock, 1);
    expect(tended).toBeGreaterThan(0);
    expect(least).toBeLessThan(58);
    expect(least).toBeGreaterThanOrEqual(29);
    expect(protein).toBeGreaterThan(0);
  });

  it('does the same while the player is away', async () => {
    const { save, clock } = await saveOf();
    const herdAfter = (eat: boolean) => {
      const later = new FakeClock();
      later.wall = clock.wall + 4 * 3_600_000;
      later.monotonic = clock.monotonic;
      const { game, frames } = resumeAt(hungry(save, eat), later);
      frames.frames(20 * FPS);
      const herd = game.port.query({ type: 'Aphids' })?.colonies.find((c) => c.plant === 0);
      return herd?.count ?? 0;
    };
    expect(herdAfter(false)).toBeGreaterThanOrEqual(59);
    const eaten = herdAfter(true);
    expect(eaten).toBeLessThan(58);
    expect(eaten).toBeGreaterThanOrEqual(29);
  });
});
