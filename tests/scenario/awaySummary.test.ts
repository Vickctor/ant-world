import { GameContainer, type GameOptions } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import type {
  LoadResult,
  SaveRepository,
  SaveWriteReport,
} from '@application/ports/SaveRepository';
import type { EpochMs } from '@domain/core/units';
import type { SaveGame } from '@domain/sim/SaveGame';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt } from '../support/resumeGame';

/**
 * „Amíg távol voltál”, end to end (M2-06, ADR-0038): the whole game, headless, coming back
 * after an absence through the debug panel's jump, its summary, and a colony's closing page.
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

const HOUR = 3_600_000;
const FPS = 60;

function boot(options: Partial<GameOptions> = {}) {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const saves = new MemoryRepository();
  const game = new GameContainer(
    { seed: 7, phase: 'established', debug: true, workers: 40, ...options },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR, saves },
  );
  game.start();
  frames.frame(0);
  frames.frames(30 * FPS);
  return { game, frames, clock, saves };
}

/** Away for `minutes`, caught up, and a few frames for the presenters. */
function away(game: GameContainer, frames: ManualFrames, minutes: number): void {
  game.debug?.away.controller.jump(minutes);
  frames.frame();
  frames.frames(FPS);
}

const absence = (game: GameContainer) => game.port.query({ type: 'Absence' });
const summary = (game: GameContainer) => game.journal.summary.getSnapshot();
const workerIds = (game: GameContainer) =>
  (game.port.query({ type: 'Colony' })?.ants ?? [])
    .filter((ant) => ant.caste === 'worker')
    .map((ant) => ant.id);

describe('the summary of an absence', () => {
  it('tells of eight hours away, opens by itself, and is saved with the game', async () => {
    const { game, frames, saves } = boot();
    away(game, frames, 8 * 60);
    const record = absence(game);
    expect(record).not.toBeNull();
    if (!record) return;
    expect(record.toWall - record.fromWall).toBeGreaterThanOrEqual(8 * HOUR);
    expect(record.restedMs).toBe(0);
    const hours = Object.values(record.weatherHours).reduce((a, b) => a + b, 0);
    expect(hours).toBeGreaterThanOrEqual(8);
    expect(hours).toBeLessThanOrEqual(9);
    expect(record.foodUsed).toBeGreaterThan(0);
    expect(record.sugarMg).toBeGreaterThan(0);
    expect(record.before.workers).toBe(40);
    expect(record.after.workers).toBe(workerIds(game).length);
    expect(record.after.eggs + record.after.larvae).toBeGreaterThan(0);
    expect(record.seen).toBe(false);
    // The scouts came upon the plant's aphids, the tenders milked them, the cleaners worked.
    expect(record.aphidsFound).toBe(1);
    expect(record.honeydewMg).toBeGreaterThan(0);
    expect(record.honeydewMg).toBeLessThan(record.sugarMg);
    expect(record.carriedOutMg).toBeGreaterThan(0);
    expect(summary(game)).toEqual({ record, open: true });
    // The catch-up's save carries it.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(saves.saved.at(-1)?.game.chronicle.lastAbsence).toEqual(record);
  });

  it('is read once: closed, it stays closed after a reload, and opens again on request', () => {
    const { game, frames, clock } = boot();
    away(game, frames, 8 * 60);
    game.journal.summary.close();
    frames.frames(FPS);
    expect(absence(game)?.seen).toBe(true);
    expect(summary(game).open).toBe(false);
    const save = (game.port as LocalSimulationPort).save(game.loop.pendingMs);
    const again = resumeAt(save, clock);
    again.frames.frames(FPS);
    expect(summary(again.game)).toMatchObject({ open: false, record: absence(game) });
    again.game.journal.summary.reopen();
    expect(summary(again.game).open).toBe(true);
  });

  it('is not written for a quiet absence under fifteen minutes, which keeps the last one', () => {
    const { game, frames } = boot();
    away(game, frames, 10);
    expect(game.catchUp.gaps.last?.plan.mode).toBe('away');
    expect(absence(game)).toBeNull();
    away(game, frames, 8 * 60);
    const long = absence(game);
    game.journal.summary.close();
    frames.frames(FPS);
    away(game, frames, 10);
    expect(absence(game)).toEqual({ ...long, seen: true });
    expect(summary(game).open).toBe(false);
  });

  it('tells even a short absence when an ant the player knew died; its news comes after', () => {
    const { game, frames } = boot();
    const [known] = workerIds(game);
    if (known === undefined) throw new Error('a worker expected');
    game.port.send({ type: 'MeetAnt', antId: known });
    game.port.send({ type: 'DebugAgeAnt', antId: known, days: 9_000 });
    frames.frames(2);
    expect(game.port.query({ type: 'Ant', id: known })?.gone).toBeNull();
    away(game, frames, 5);
    const record = absence(game);
    expect(record?.familiar).toEqual([known]);
    expect(record?.departed.age).toBeGreaterThanOrEqual(1);
    expect(summary(game).open).toBe(true);
    expect(game.departures.getSnapshot().notices).toEqual([]);
    game.journal.summary.close();
    expect(game.departures.getSnapshot().notices.map((notice) => notice.antId)).toEqual([known]);
    // Its body is carried out in the hours after.
    away(game, frames, 3 * 60);
    expect(absence(game)?.bodiesCarried).toBeGreaterThanOrEqual(1);
  });

  it('tells of a colony that died out, and then its closing page opens', () => {
    const { game, frames } = boot({ difficulty: 'realistic', colonyName: 'Lóhere' });
    const ants = game.port.query({ type: 'Colony' })?.ants ?? [];
    for (const ant of ants) game.port.send({ type: 'DebugAgeAnt', antId: ant.id, days: 9_000 });
    frames.frames(2);
    away(game, frames, 30);
    const record = absence(game);
    expect(record).toMatchObject({ ended: true, queen: 'died' });
    expect(record?.after.workers).toBe(0);
    expect(game.journal.closing.getSnapshot().life).toMatchObject({
      name: 'Lóhere',
      ended: true,
      peakWorkers: 40,
    });
    const life = game.journal.closing.getSnapshot().life;
    expect(life?.remembered.some((ant) => ant.caste === 'queen')).toBe(true);
  });
});
