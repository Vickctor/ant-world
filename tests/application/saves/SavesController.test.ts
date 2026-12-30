import type {
  FileResult,
  Replacement,
  SaveArchive,
  SaveCopy,
  TimedSave,
} from '@application/ports/SaveArchive';
import type { StoragePersistence } from '@application/ports/StoragePersistence';
import { type RunningGame, SavesController } from '@application/saves/SavesController';
import { epochMs } from '@domain/core/units';
import { describe, expect, it, vi } from 'vitest';
import { sampleSave } from '../../support/saveFixtures';

const GAME = sampleSave(10);
const NOW: TimedSave = { game: GAME, savedAt: epochMs(2_000) };
const FILE: TimedSave = { game: sampleSave(20), savedAt: epochMs(1_000) };
const DAILY: SaveCopy = {
  id: 'daily:2026-12-14',
  kind: 'daily',
  savedAt: epochMs(500),
  game: GAME,
  problem: null,
  cause: null,
};

class FakeArchive implements SaveArchive {
  readonly log: string[];
  readonly replaced: Replacement[] = [];
  failReplace = false;
  file: FileResult = { kind: 'read', save: FILE };

  constructor(log: string[]) {
    this.log = log;
  }

  list = vi.fn(async (): Promise<readonly SaveCopy[]> => [DAILY]);

  async replace(replacement: Replacement): Promise<void> {
    this.log.push(`replace:${replacement.cause}`);
    if (this.failReplace) throw new Error('quota');
    this.replaced.push(replacement);
  }

  async exportFile(save: TimedSave): Promise<Uint8Array> {
    return new Uint8Array([save.savedAt % 256]);
  }

  async latestFile(): Promise<null> {
    return null;
  }

  async readFile(): Promise<FileResult> {
    return this.file;
  }

  async rawFile(id: string): Promise<Uint8Array | null> {
    return id === DAILY.id ? new Uint8Array([7]) : null;
  }
}

/** The running game's side, keeping the order of what was done to it. */
function runningGame(log: string[]): RunningGame {
  return {
    saveNow: async () => {
      log.push('saveNow');
    },
    stop: () => log.push('stop'),
    resume: () => log.push('resume'),
    current: () => {
      log.push('current');
      return NOW;
    },
  };
}

function setup(options: { running?: boolean; persistence?: StoragePersistence } = {}) {
  const log: string[] = [];
  const archive = new FakeArchive(log);
  const onReplaced = vi.fn(() => log.push('reload'));
  const onError = vi.fn();
  const controller = new SavesController({
    archive,
    game: options.running === false ? null : runningGame(log),
    persistence: options.persistence ?? null,
    onReplaced,
    onError,
  });
  return { log, archive, controller, onReplaced, onError };
}

describe('SavesController', () => {
  it('lists the copies when the page opens, and tells when it changes', async () => {
    const { controller } = setup();
    const changes = vi.fn();
    controller.subscribe(changes);
    const opening = controller.open();
    expect(controller.state.activity).toBe('loading');
    await opening;
    expect(controller.state).toMatchObject({ copies: [DAILY], activity: 'idle', failure: null });
    expect(changes).toHaveBeenCalledTimes(2);
  });

  it('restores a copy: saves, stops writing, keeps the running game, then starts again', async () => {
    const { log, archive, controller, onReplaced } = setup();
    await controller.restore(DAILY.id);
    expect(log).toEqual(['saveNow', 'stop', 'current', 'replace:restore', 'reload']);
    expect(archive.replaced).toEqual([
      { cause: 'restore', current: NOW, next: { copy: DAILY.id } },
    ]);
    expect(onReplaced).toHaveBeenCalledOnce();
    expect(controller.state.activity).toBe('working'); // until the page starts again
  });

  it('writes again and says so when the change could not be stored', async () => {
    const { log, archive, controller, onReplaced, onError } = setup();
    archive.failReplace = true;
    await controller.restore(DAILY.id);
    expect(log).toEqual(['saveNow', 'stop', 'current', 'replace:restore', 'resume']);
    expect(onReplaced).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledOnce();
    expect(controller.state).toMatchObject({ activity: 'idle', failure: 'replace' });
  });

  it('reads a file, waits for the yes, then plays it', async () => {
    const { archive, controller, onReplaced } = setup();
    await controller.readFile(new Uint8Array([1]));
    expect(controller.state.pendingImport).toEqual(FILE);
    expect(archive.replaced).toEqual([]);
    await controller.confirmImport();
    expect(archive.replaced).toEqual([{ cause: 'import', current: NOW, next: FILE }]);
    expect(onReplaced).toHaveBeenCalledOnce();
  });

  it('says why a file does not load, and forgets it when cancelled', async () => {
    const { archive, controller } = setup();
    archive.file = { kind: 'failed', problem: 'newer' };
    await controller.readFile(new Uint8Array([1]));
    expect(controller.state).toMatchObject({ pendingImport: null, importProblem: 'newer' });
    controller.cancelImport();
    expect(controller.state.importProblem).toBeNull();
    await controller.confirmImport(); // nothing waits
    expect(archive.replaced).toEqual([]);
  });

  it('keeps the running game for a new colony without starting the page again', async () => {
    const { log, archive, controller, onReplaced } = setup();
    expect(await controller.keepForNewColony()).toBe(true);
    expect(archive.replaced).toEqual([{ cause: 'new-colony', current: NOW, next: null }]);
    expect(log.at(-1)).toBe('replace:new-colony');
    expect(onReplaced).not.toHaveBeenCalled();
  });

  it('restores on the restore page, where no game runs and none is kept', async () => {
    const { log, archive, controller } = setup({ running: false });
    expect(controller.running).toBe(false);
    await controller.restore(DAILY.id);
    expect(log).toEqual(['replace:restore', 'reload']);
    expect(archive.replaced[0]?.current).toBeNull();
    expect(await controller.exportFile()).toBeNull();
  });

  it('exports the running game as it is now', async () => {
    const { controller } = setup();
    expect(await controller.exportFile()).toEqual({
      bytes: new Uint8Array([2_000 % 256]),
      colonyName: GAME.config.colonyName,
      savedAt: NOW.savedAt,
    });
    expect(await controller.rawFile(DAILY.id)).toEqual(new Uint8Array([7]));
  });

  it('asks for persistent storage only where it is not given yet', async () => {
    const persist = vi.fn(async () => true);
    const given = setup({ persistence: { persisted: async () => true, persist } });
    await given.controller.checkPersistence(true);
    expect(given.controller.state.persistence).toBe('persistent');
    expect(persist).not.toHaveBeenCalled();

    const refused = vi.fn(async () => false);
    const notGiven = setup({ persistence: { persisted: async () => false, persist: refused } });
    await notGiven.controller.checkPersistence(false);
    expect(refused).not.toHaveBeenCalled();
    await notGiven.controller.checkPersistence(true);
    expect(refused).toHaveBeenCalledOnce();
    expect(notGiven.controller.state.persistence).toBe('best-effort');
  });
});
