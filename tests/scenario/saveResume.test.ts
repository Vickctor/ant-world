import { GameContainer } from '@app/GameContainer';
import type {
  LoadResult,
  SaveRepository,
  SaveWriteReport,
} from '@application/ports/SaveRepository';
import { SOIL_MATERIALS } from '@content/soil/soilMaterials';
import type { EpochMs } from '@domain/core/units';
import type { Command } from '@domain/sim/Command';
import type { SaveGame } from '@domain/sim/SaveGame';
import { BASE_STEP_MS } from '@domain/sim/timing';
import { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import { SaveCodec } from '@infrastructure/persistence/SaveCodec';
import { describe, expect, it } from 'vitest';
import { DAYTIME_CALENDAR, FakeClock, ManualFrames } from '../support/fakePlatform';
import { resumeAt, stateHash } from '../support/resumeGame';
import { outsideSplit } from '../support/shares';

/**
 * The whole save, end to end (M2-04, acceptance): a busy colony is saved in the middle of its
 * work — food in the garden and ants carrying it, aphids being milked, marks and a changed
 * split, young of every stage, waste, a dead worker and a known one, the time of day not
 * followed, biology and the garden's time sped up, the weather left to itself. The save goes
 * through the stored envelope (a structured clone, as IndexedDB keeps it) and through an
 * export file, and both copies go on exactly like the unbroken run, frame by frame, the same
 * commands reaching all three after the load.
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
const SLOW_MS = 240_000;
const CODEC = new SaveCodec('test', new SoilMaterialTable(SOIL_MATERIALS));

/** A colony of 30 workers, busy with everything the game has. */
function busyColony() {
  const clock = new FakeClock();
  const frames = new ManualFrames(clock);
  const saves = new MemoryRepository();
  const game = new GameContainer(
    { seed: 11, phase: 'established', debug: true, workers: 30, difficulty: 'normal' },
    { wallClock: clock, frames, calendar: DAYTIME_CALENDAR, saves },
  );
  game.start();
  frames.frame(0);
  frames.frames(2 * FPS);
  const workers = (game.port.query({ type: 'Colony' })?.ants ?? []).filter(
    (ant) => ant.caste === 'worker',
  );
  const [known, old] = workers.map((ant) => ant.id);
  if (known === undefined || old === undefined) throw new Error('workers expected');
  const setUp: Command[] = [
    { type: 'DebugSetWeather', kind: 'clear' },
    { type: 'SetWorkShares', shares: outsideSplit(60, 25, 15) },
    { type: 'MarkSurface', kind: 'avoid', x: -60, z: 120, radiusMm: 30 },
    { type: 'MarkSurface', kind: 'gather', x: 120, z: -20, radiusMm: 40 },
    { type: 'DebugDropFood', kind: 'apple' },
    { type: 'DebugDropFood', kind: 'insect' },
    { type: 'DebugAddBrood', stage: 'egg', count: 6 },
    { type: 'DebugAddBrood', stage: 'larva', count: 6 },
    { type: 'DebugAddBrood', stage: 'pupa', count: 3 },
    { type: 'DebugAddWaste', mg: 20 },
    { type: 'SetFollowDay', follow: false },
    { type: 'MeetAnt', antId: known },
    { type: 'RenameAnt', antId: known, name: 'Pihe' },
    { type: 'DebugAgeAnt', antId: old, days: 9_000 },
    { type: 'DebugSetBioScale', scale: 400 },
    { type: 'DebugSetWorldScale', scale: 30 },
  ];
  for (const command of setUp) game.port.send(command);
  frames.frames(30 * FPS);
  game.port.send({ type: 'DebugSetWeather', kind: null });
  frames.frames(60 * FPS);
  return { game, frames, clock, saves };
}

/** What every game gets at the same frame after the load. */
const LATER: readonly Command[] = [
  { type: 'DebugDropFood', kind: 'biscuit' },
  { type: 'MarkSurface', kind: 'gather', x: -100, z: -80, radiusMm: 35 },
  { type: 'ClearMark', markId: 1 },
  { type: 'SetWorkShares', shares: outsideSplit(30, 40, 30) },
  { type: 'DebugSetWeather', kind: 'rain' },
];

describe('a save in the middle of everything', () => {
  it(
    'goes on exactly like the unbroken run, from the stored copy and from a file',
    async () => {
      const first = busyColony();
      await first.game.saves?.saveNow();
      const saved = first.saves.saved.at(-1);
      if (!saved) throw new Error('a save expected');
      // Everything is in it: a busy colony, not an empty one.
      const { world } = saved.game;
      expect(world.food?.items.length).toBeGreaterThan(0);
      expect(world.marks?.marks).toHaveLength(2);
      expect(world.colony?.brood?.cohorts.length).toBeGreaterThan(0);
      expect(world.colony?.departed.map((ant) => ant.name)).toEqual([]);
      expect(world.labor).not.toBeNull();

      // As IndexedDB keeps it, and as a file.
      const stored = CODEC.decode(structuredClone(CODEC.encode(saved.game, saved.savedAt).record));
      const fromFile = await CODEC.fromFile(await CODEC.toFile(saved.game, saved.savedAt));
      expect(fromFile.game).toEqual(stored.game);
      const games = [
        first,
        resumeAt(stored.game, first.clock),
        resumeAt(fromFile.game, first.clock),
      ];
      const hashes = () => games.map(({ game }) => stateHash(game));
      expect(new Set(hashes()).size).toBe(1);

      for (let i = 0; i < 90 * FPS; i++) {
        if (i === 30 * FPS) {
          for (const { game } of games) for (const command of LATER) game.port.send(command);
        }
        for (const { frames } of games) frames.frame();
        if (i % 30 === 0) expect(new Set(hashes()).size).toBe(1);
      }
      expect(new Set(hashes()).size).toBe(1);
      // Ninety seconds went by in each, the same in all three.
      const steps = first.game.port.query({ type: 'Time' }).tick - saved.game.time.tick;
      expect(steps * BASE_STEP_MS).toBeGreaterThanOrEqual(89_000);
      const ant = (game: GameContainer) => game.port.query({ type: 'Ant', id: 1 });
      expect(ant(games[1]?.game ?? first.game)).toEqual(ant(first.game));
      const marks = (game: GameContainer | undefined) => game?.port.query({ type: 'Marks' })?.marks;
      expect(marks(games[2]?.game)).toEqual(marks(first.game));
    },
    SLOW_MS,
  );
});
