import { GameContainer, type GameOptions } from '@app/GameContainer';
import type { LocalSimulationPort } from '@application/LocalSimulationPort';
import type {
  LoadResult,
  SaveRepository,
  SaveWriteReport,
} from '@application/ports/SaveRepository';
import type { EpochMs } from '@domain/core/units';
import type { SaveGame } from '@domain/sim/SaveGame';
import { REGION_NEST } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/**
 * An absence, end to end (M2-05, ADR-0037): the whole game, headless, coming back hours later
 * through the debug panel's jump or a save loaded later.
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
  frames.frames(2 * 60 * FPS);
  return { game, frames, clock, saves };
}

const jump = (game: GameContainer, hours: number) => game.debug?.away.controller.jump(hours * 60);
const time = (game: GameContainer) => game.port.query({ type: 'Time' });
const lifeDeeds = (game: GameContainer) =>
  game.work.labor.agents.ants.reduce((n, ant) => n + ant.life.loads + ant.life.feedings, 0);

describe('catching up an absence', () => {
  it('comes back eight hours later to a colony that lived them', async () => {
    const { game, frames, saves } = boot();
    const before = time(game);
    const deeds = lifeDeeds(game);
    const saved = saves.saved.length;
    jump(game, 8);
    frames.frame();
    const after = time(game);
    expect(after.wallMs - before.wallMs).toBeGreaterThanOrEqual(8 * HOUR);
    // Eight hours at the colony's biological pace (×20): more than six days of its life.
    expect(after.bioMs - before.bioMs).toBeGreaterThan(6 * 24 * HOUR);
    // Five-minute steps: 96, and one for the moment the jump came between frames.
    expect(game.catchUp.gaps.last?.plan).toMatchObject({ mode: 'away', stepMs: 300_000 });
    expect(game.catchUp.gaps.last?.plan.steps).toBeGreaterThanOrEqual(96);
    expect(game.catchUp.journal.count('FoodFound')).toBeGreaterThan(0);
    expect(lifeDeeds(game)).toBeGreaterThan(deeds);
    const brood = game.port.query({ type: 'Brood' });
    expect((brood?.eggs ?? 0) + (brood?.larvae ?? 0)).toBeGreaterThan(0);
    const needs = game.port.query({ type: 'Needs' });
    expect(needs?.sugar.level).toBeGreaterThan(20);
    // The ants stand where their work had them: some out in the garden, the rest in the nest.
    const { moves, agents } = game.work.labor;
    let outside = 0;
    for (let i = 0; i < agents.count; i++) if (moves.region[i] !== REGION_NEST) outside++;
    expect(outside).toBeGreaterThan(0);
    expect(outside).toBeLessThan(agents.count);
    // …and it was saved as soon as it was caught up.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(saves.saved.length).toBe(saved + 1);
    expect(saves.saved.at(-1)?.game.time.wallMs).toBe(after.wallMs);
    // Then it goes on live.
    frames.frames(60 * FPS);
    expect(time(game).tick).toBeGreaterThan(after.tick + 2_900);
  });

  it('catches an absence up alike every time', () => {
    const { game, clock } = boot();
    const save = (game.port as LocalSimulationPort).save(game.loop.pendingMs);
    const hashes = [0, 1].map(() => {
      const again = resumeAt(save, clock);
      again.game.debug?.away.controller.jump(5 * 60);
      again.frames.frame();
      return stateHash(again.game);
    });
    expect(hashes[0]).toBe(hashes[1]);
  });

  it('meets the same weather and the same food as live play', () => {
    const { game, clock } = boot();
    const save = (game.port as LocalSimulationPort).save(game.loop.pendingMs);
    const live = resumeAt(save, clock);
    let appeared = 0;
    live.game.port.on('FoodAppeared', () => appeared++);
    live.frames.frames(20 * 60 * FPS);
    const away = resumeAt(save, clock);
    away.game.debug?.away.controller.jump(20);
    away.frames.frame();
    const weather = (g: GameContainer) => {
      const w = g.port.query({ type: 'Weather' });
      return w && { kind: w.kind, since: w.since, forecast: w.forecast };
    };
    expect(weather(away.game)).toEqual(weather(live.game));
    expect(away.game.catchUp.journal.count('FoodAppeared')).toBe(appeared);
  });

  it('lets the colony rest beyond the mode’s cap (kid mode: a day)', () => {
    const { game, frames } = boot({ difficulty: 'kid' });
    const before = time(game);
    jump(game, 30);
    frames.frame();
    const plan = game.catchUp.gaps.last?.plan;
    expect(plan && plan.liveFrom - plan.fromWall).toBeCloseTo(6 * HOUR, -3);
    // The colony lived a day of the thirty hours (×20), the garden all of them.
    const after = time(game);
    expect(after.bioMs - before.bioMs).toBeCloseTo(24 * HOUR * 20, -5);
    expect(after.worldMs - before.worldMs).toBeGreaterThanOrEqual(30 * HOUR);
  });

  it('lets the time go while the colony is being founded', () => {
    const { game, frames } = boot({ phase: 'founding' });
    const tick = time(game).tick;
    jump(game, 8);
    frames.frame();
    expect(game.catchUp.gaps.last).toBeNull();
    expect(game.catchUp.gaps.discardedMs).toBeGreaterThanOrEqual(8 * HOUR);
    expect(time(game).tick).toBeLessThanOrEqual(tick + 3);
  });

  it('replays a short absence with live steps', () => {
    const { game, frames } = boot();
    const before = time(game);
    jump(game, 1 / 60);
    frames.frame();
    expect(game.catchUp.gaps.last?.plan.mode).toBe('replay');
    // A minute of 20 ms steps, and the frame the jump came in.
    expect(time(game).tick - before.tick).toBeGreaterThanOrEqual(3_000);
    expect(time(game).tick - before.tick).toBeLessThanOrEqual(3_001);
    expect(time(game).wallMs - before.wallMs).toBeGreaterThanOrEqual(60_000);
  });
});
