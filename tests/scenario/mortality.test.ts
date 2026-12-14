import { GameContainer, type GameOptions } from '@app/GameContainer';
import type {
  LoadResult,
  SaveRepository,
  SaveWriteReport,
} from '@application/ports/SaveRepository';
import { HUD_BALANCE } from '@content/balance/hud';
import { MORTALITY_BALANCE } from '@content/balance/mortality';
import type { DomainEventOf } from '@domain/core/DomainEvent';
import type { EpochMs } from '@domain/core/units';
import type { SaveGame } from '@domain/sim/SaveGame';
import { REGION_NEST } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';

/**
 * Dying, end to end (M2-03, ADR-0035): the whole game, headless. An old worker dies where it
 * stands and a cleaner carries the body out to the midden; the colony remembers an ant the
 * player knew, and tells of it; where nobody dies, the old ant walks out of the garden; a long
 * famine kills in normal mode and nobody in kid mode, and ends the colony only in realistic
 * mode; and a save taken in the middle of it all goes on exactly like the unbroken run.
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
const SLOW_MS = 180_000;
/** Older than any ant gets (the debug command's days of wear). */
const VERY_OLD_DAYS = 9_000;
/** The debug accelerator's most: a biological day in under nine seconds. */
const FAST = 10_000;
const BIO_DAY_FRAMES = Math.ceil((86_400 / FAST) * FPS);

type Departure = DomainEventOf<'AntDeparted'>;

/** A started game with the weather held fair, and everything it tells of its dead. */
function boot(options: Partial<GameOptions> = {}, clock = new FakeClock()) {
  const frames = new ManualFrames(clock);
  const saves = new MemoryRepository();
  const game = new GameContainer(
    { seed: 7, phase: 'established', debug: true, ...options },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR, saves },
  );
  const departed: Departure[] = [];
  game.port.on('AntDeparted', (event) => departed.push(event));
  game.start();
  frames.frame(0);
  frames.frames(2 * FPS);
  game.port.send({ type: 'DebugSetWeather', kind: 'clear' });
  frames.frames(1);
  return { game, frames, clock, saves, departed };
}

const workersOf = (game: GameContainer) =>
  (game.port.query({ type: 'Colony' })?.ants ?? []).filter((ant) => ant.caste === 'worker');

const losses = (game: GameContainer) => {
  const info = game.port.query({ type: 'Losses' });
  if (!info) throw new Error('a colony expected');
  return info;
};

/** A worker that is in the nest now. */
function workerInNest(game: GameContainer): number {
  for (const { id } of workersOf(game)) {
    if (game.port.query({ type: 'Ant', id })?.activity?.region === REGION_NEST) return id;
  }
  throw new Error('a worker in the nest expected');
}

/** Runs until `ready` holds, a second at a time, for at most `limit` minutes. */
function until(frames: ManualFrames, ready: () => boolean, limit: number): void {
  for (let s = 0; s < limit * 60 && !ready(); s++) frames.frames(FPS);
  if (!ready()) throw new Error('it did not happen in time');
}

describe('dying', () => {
  it(
    'an old worker dies in the nest, and a cleaner carries the body out to the midden',
    () => {
      const { game, frames, departed } = boot();
      const before = workersOf(game).length;
      const midden = game.port.query({ type: 'Waste' })?.middenMg ?? 0;
      const id = workerInNest(game);
      game.port.send({ type: 'DebugAgeAnt', antId: id, days: VERY_OLD_DAYS });
      until(frames, () => departed.length > 0, 1);
      expect(departed).toEqual([expect.objectContaining({ antId: id, cause: 'age' })]);
      expect(workersOf(game)).toHaveLength(before - 1);
      expect(losses(game)).toMatchObject({ bodies: 1, bodiesInNest: 1 });
      // Nobody knew it: the colony does not remember it.
      expect(game.port.query({ type: 'Ant', id })).toBeNull();
      expect(game.departures.getSnapshot().notices).toEqual([]);

      // A cleaner picks the body up, and it lies on the midden at the end of the trip.
      const kinds = new Set<string>();
      const carried = () => (game.port.query({ type: 'Waste' })?.middenMg ?? 0) - midden;
      const body = MORTALITY_BALANCE.corpses.massMg.worker;
      for (let s = 0; s < 8 * 60 && carried() < body - 1e-6; s++) {
        frames.frames(FPS);
        for (const { id: other } of workersOf(game)) {
          const kind = game.port.query({ type: 'Ant', id: other })?.activity?.kind;
          if (kind) kinds.add(kind);
        }
      }
      expect(carried()).toBeGreaterThanOrEqual(body - 1e-6);
      expect(kinds).toContain('carryingCorpse');
      expect(losses(game).bodies).toBe(0);
      expect(departed).toHaveLength(1);
    },
    SLOW_MS,
  );

  it('remembers an ant the player picked: a quiet line, then its card as a memorial', () => {
    const { game, frames, clock } = boot();
    const id = workerInNest(game);
    game.selection.select(id);
    frames.frames(FPS);
    const name = game.antCard.getSnapshot().card?.name;
    expect(game.antCard.getSnapshot()).toMatchObject({ card: { id, gone: null }, following: true });

    game.port.send({ type: 'DebugAgeAnt', antId: id, days: VERY_OLD_DAYS });
    until(frames, () => game.departures.getSnapshot().notices.length > 0, 1);
    expect(game.departures.getSnapshot().notices).toEqual([
      expect.objectContaining({ antId: id, name, caste: 'worker', cause: 'age' }),
    ]);
    frames.frames(FPS);
    // The card stays open as a memorial; there is nothing to follow.
    expect(game.selection.selected).toBe(id);
    expect(game.antCard.getSnapshot()).toMatchObject({
      card: { id, name, gone: { cause: 'age', daysAgo: 0 } },
      following: false,
    });
    expect(losses(game).remembered).toBe(1);

    // The line fades by itself; the card and the memory stay.
    clock.advance(HUD_BALANCE.departureNotice.showMs);
    frames.frames(FPS);
    expect(game.departures.getSnapshot().notices).toEqual([]);
    expect(game.antCard.getSnapshot().card?.gone).not.toBeNull();
  });

  it(
    'in kid mode the old ant says goodbye and walks out of the garden: no body',
    () => {
      const { game, frames, departed } = boot({ difficulty: 'kid' });
      const before = workersOf(game).length;
      const id = workerInNest(game);
      game.selection.select(id);
      game.port.send({ type: 'DebugAgeAnt', antId: id, days: VERY_OLD_DAYS });
      until(frames, () => game.port.query({ type: 'Ant', id })?.leaving === true, 1);
      expect(workersOf(game)).toHaveLength(before);
      until(frames, () => game.port.query({ type: 'Ant', id })?.activity?.kind === 'leaving', 2);

      until(frames, () => departed.length > 0, 10);
      expect(departed).toEqual([expect.objectContaining({ antId: id, cause: 'farewell' })]);
      expect(workersOf(game)).toHaveLength(before - 1);
      expect(losses(game).bodies).toBe(0);
      expect(game.antCard.getSnapshot().card?.gone?.cause).toBe('farewell');
    },
    SLOW_MS,
  );

  it(
    'in kid mode a month of empty stores kills nobody',
    () => {
      const { game, frames, departed } = boot({ difficulty: 'kid' });
      game.port.send({ type: 'DebugSetBioScale', scale: FAST });
      for (let day = 0; day < 30; day++) {
        game.port.send({ type: 'DebugEmptyStores' });
        frames.frames(BIO_DAY_FRAMES);
      }
      expect(losses(game).hunger.days).toBeGreaterThan(0);
      expect(departed.filter((event) => event.cause !== 'farewell')).toEqual([]);
      expect(losses(game).bodies).toBe(0);
      expect(game.port.query({ type: 'Colony' })?.ants[0]?.caste).toBe('queen');
      expect(losses(game).queenCondition).toBe(1);
    },
    SLOW_MS,
  );

  it(
    'in normal mode a long famine takes the oldest workers, but never the last ones or the queen',
    () => {
      const { game, frames, departed } = boot({ workers: 24 });
      const grace = losses(game).hunger.graceDays;
      const oldest = [...workersOf(game)].sort((a, b) => a.bornAt - b.bornAt)[0]?.id;
      game.port.send({ type: 'DebugSetBioScale', scale: FAST });
      // Within the colony's patience nobody starves.
      for (let day = 0; day < Math.floor(grace / 2); day++) {
        game.port.send({ type: 'DebugEmptyStores' });
        frames.frames(BIO_DAY_FRAMES);
      }
      expect(departed.filter((event) => event.cause !== 'age')).toEqual([]);
      for (let day = 0; day < 3 * grace; day++) {
        game.port.send({ type: 'DebugEmptyStores' });
        frames.frames(BIO_DAY_FRAMES);
      }
      const starved = departed.filter((event) => event.cause !== 'age');
      expect(starved.length).toBeGreaterThan(3);
      expect(starved[0]?.antId).toBe(oldest);
      expect(workersOf(game).length).toBeGreaterThanOrEqual(3);
      // The queen weakens, and lives.
      expect(departed.some((event) => event.caste === 'queen')).toBe(false);
      expect(losses(game).queenCondition).toBeLessThan(1);
      expect(losses(game).pace).toBeLessThan(1);
    },
    SLOW_MS,
  );

  it(
    'in realistic mode the famine takes the queen too, and the colony ends',
    () => {
      const { game, frames, departed } = boot({ difficulty: 'realistic' });
      let ended = 0;
      game.port.on('ColonyEnded', () => ended++);
      const queen = game.port.query({ type: 'Colony' })?.ants[0];
      game.port.send({ type: 'DebugSetBioScale', scale: FAST });
      for (let day = 0; day < 400 && ended === 0; day++) {
        game.port.send({ type: 'DebugEmptyStores' });
        frames.frames(BIO_DAY_FRAMES);
      }
      expect(ended).toBe(1);
      expect(game.port.query({ type: 'Colony' })?.ants).toEqual([]);
      // The queen is always remembered, and told of.
      expect(departed.filter((event) => event.caste === 'queen')).toEqual([
        expect.objectContaining({ antId: queen?.id, familiar: true }),
      ]);
      expect(game.port.query({ type: 'Ant', id: queen?.id ?? -1 })?.gone).not.toBeNull();
      frames.frames(FPS);
      expect(game.departures.getSnapshot().ended).toBe(true);
      // The empty colony runs on without a fault.
      frames.frames(10 * FPS);
      expect(game.hud.getSnapshot().census).toMatchObject({ ants: 0 });
    },
    SLOW_MS,
  );

  it(
    'a save taken with a body in the nest and an ant known goes on exactly like the unbroken run',
    async () => {
      const first = boot();
      const [known, old] = workersOf(first.game).map((ant) => ant.id);
      if (known === undefined || old === undefined) throw new Error('two workers expected');
      first.game.selection.select(known);
      first.game.port.send({ type: 'DebugAgeAnt', antId: known, days: VERY_OLD_DAYS });
      until(first.frames, () => first.departed.length > 0, 1);
      first.game.port.send({ type: 'DebugEmptyStores' });
      first.game.port.send({ type: 'DebugAgeAnt', antId: old, days: VERY_OLD_DAYS });
      first.frames.frames(2 * FPS);
      expect(losses(first.game)).toMatchObject({ remembered: 1 });
      expect(losses(first.game).bodies).toBeGreaterThan(0);

      await first.game.saves?.saveNow();
      const save = first.saves.saved.at(-1);
      if (!save) throw new Error('a save expected');
      const second = resumeAt(save.game, first.clock);
      expect(stateHash(second.game)).toBe(stateHash(first.game));
      for (let i = 0; i < 60 * FPS; i++) {
        first.frames.frame();
        second.frames.frame();
        if (i % 10 === 0) expect(stateHash(second.game)).toBe(stateHash(first.game));
      }
      expect(stateHash(second.game)).toBe(stateHash(first.game));
      expect(losses(second.game)).toEqual(losses(first.game));
      expect(second.game.port.query({ type: 'Ant', id: known })).toEqual(
        first.game.port.query({ type: 'Ant', id: known }),
      );
    },
    SLOW_MS,
  );
});
