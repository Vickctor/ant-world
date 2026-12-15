import 'fake-indexeddb/auto';
import { type EpochMs, epochMs } from '@domain/core/units';
import type { SaveGame } from '@domain/sim/SaveGame';
import { localDay } from '@infrastructure/persistence/dailyCopies';
import { IndexedDbSaveRepository } from '@infrastructure/persistence/IndexedDbSaveRepository';
import { SaveCodec } from '@infrastructure/persistence/SaveCodec';
import { SaveDatabase } from '@infrastructure/persistence/SaveDatabase';
import { decodeSaveFile } from '@infrastructure/persistence/saveFile';
import { openDB } from 'idb';
import { afterEach, describe, expect, it } from 'vitest';
import { runSteps, saveTestSimulation } from '../../support/saveFixtures';
import { MATERIALS } from '../../support/soilFixtures';

/**
 * The copies beside the latest save (M2-04, ADR-0036): the days' first saves, the state
 * before the last change, and the save as a file.
 */

const DAY_MS = 86_400_000;
let databases = 0;
const open: IndexedDbSaveRepository[] = [];

/** A repository whose days are whole multiples of `DAY_MS` since 0, so tests pick them. */
function repository(days = 5) {
  const name = `test-archive-${++databases}`;
  const repo = new IndexedDbSaveRepository(new SaveCodec('test', MATERIALS), {
    name,
    days,
    dayOf: (savedAt) => `day-${String(Math.floor(savedAt / DAY_MS)).padStart(4, '0')}`,
  });
  open.push(repo);
  return { repo, name };
}

/** Saves of one game at ticks 10, 20, 30…, each a different state. */
function saves(count: number): SaveGame[] {
  const simulation = saveTestSimulation({ seed: 5 });
  return Array.from({ length: count }, () => {
    runSteps(simulation, 10);
    return simulation.save();
  });
}

function first<T>(items: readonly T[]): T {
  const item = items[0];
  if (item === undefined) throw new Error('an item expected');
  return item;
}

const at = (day: number, hour = 9): EpochMs => epochMs(day * DAY_MS + hour * 3_600_000);

afterEach(async () => {
  await Promise.all(open.splice(0).map((repo) => repo.close()));
});

describe('the save archive', () => {
  it("keeps each day's first save, for the last five days", async () => {
    const { repo } = repository();
    const all = saves(8);
    // Eight saves over seven days: two on day 1, then one a day.
    const days = [1, 1, 2, 3, 4, 5, 6, 7];
    for (const [i, game] of all.entries()) await repo.save(game, at(days[i] ?? 0, 9 + i));

    const daily = (await repo.list()).filter((copy) => copy.kind === 'daily');
    expect(daily.map((copy) => copy.id)).toEqual([
      'daily:day-0007',
      'daily:day-0006',
      'daily:day-0005',
      'daily:day-0004',
      'daily:day-0003',
    ]);
    // Each is that day's first save, never rewritten by a later one the same day.
    expect(daily.map((copy) => copy.game)).toEqual([all[7], all[6], all[5], all[4], all[3]]);
  });

  it('lists the ring newest first, then the daily copies, then the previous one', async () => {
    const { repo } = repository();
    const [a, b, c] = saves(3);
    if (!a || !b || !c) throw new Error('three saves expected');
    await repo.save(a, at(1));
    await repo.save(b, at(1, 10));
    await repo.replace({ cause: 'import', current: { game: b, savedAt: at(1, 11) }, next: null });
    await repo.save(c, at(2));

    const copies = await repo.list();
    expect(copies.map((copy) => [copy.kind, copy.cause, copy.savedAt])).toEqual([
      ['latest', null, at(2)],
      ['recent', null, at(1, 10)],
      ['recent', null, at(1)],
      ['daily', null, at(2)],
      ['daily', null, at(1)],
      ['previous', 'import', at(1, 11)],
    ]);
    expect(copies.every((copy) => copy.problem === null)).toBe(true);
  });

  it('restores a daily copy: the running game becomes the previous one', async () => {
    const { repo } = repository();
    const [yesterday, today, running] = saves(3);
    if (!yesterday || !today || !running) throw new Error('three saves expected');
    await repo.save(yesterday, at(1));
    await repo.save(today, at(2));
    await repo.replace({
      cause: 'restore',
      current: { game: running, savedAt: at(2, 12) },
      next: { copy: 'daily:day-0001' },
    });

    const loaded = await repo.load();
    expect(loaded).toMatchObject({ kind: 'loaded', copy: 0, savedAt: at(1) });
    expect(loaded.kind === 'loaded' && loaded.game).toEqual(yesterday);
    const previous = (await repo.list()).find((copy) => copy.kind === 'previous');
    expect(previous).toMatchObject({ cause: 'restore', savedAt: at(2, 12), game: running });
    // The daily copies stay as they were.
    const daily = (await repo.list()).filter((copy) => copy.kind === 'daily');
    expect(daily.map((copy) => copy.game)).toEqual([today, yesterday]);
  });

  it('bringing the previous one back swaps the two', async () => {
    const { repo } = repository();
    const [older, newer] = saves(2);
    if (!older || !newer) throw new Error('two saves expected');
    await repo.save(older, at(1));
    await repo.replace({
      cause: 'new-colony',
      current: { game: older, savedAt: at(1, 10) },
      next: null,
    });
    await repo.save(newer, at(1, 11)); // the new colony's first save

    await repo.replace({
      cause: 'restore',
      current: { game: newer, savedAt: at(1, 12) },
      next: { copy: 'previous' },
    });
    const loaded = await repo.load();
    expect(loaded.kind === 'loaded' && loaded.game).toEqual(older);
    const previous = (await repo.list()).find((copy) => copy.kind === 'previous');
    expect(previous).toMatchObject({ cause: 'restore', game: newer });
  });

  it('imports a game as the latest save, keeping the running one', async () => {
    const { repo } = repository();
    const [running, imported] = saves(2);
    if (!running || !imported) throw new Error('two saves expected');
    await repo.save(running, at(3));
    const file = await repo.exportFile({ game: imported, savedAt: at(1) });
    const read = await repo.readFile(file);
    if (read.kind !== 'read') throw new Error('the file should read');
    expect(read.save).toEqual({ game: imported, savedAt: at(1) });

    await repo.replace({
      cause: 'import',
      current: { game: running, savedAt: at(3, 10) },
      next: read.save,
    });
    const loaded = await repo.load();
    expect(loaded).toMatchObject({ kind: 'loaded', savedAt: at(1) });
    expect(loaded.kind === 'loaded' && loaded.game).toEqual(imported);
  });

  it('changes nothing when the copy to restore is gone', async () => {
    const { repo } = repository();
    const [only] = saves(1);
    if (!only) throw new Error('a save expected');
    await repo.save(only, at(1));
    await expect(
      repo.replace({
        cause: 'restore',
        current: { game: only, savedAt: at(1, 10) },
        next: { copy: 'daily:day-0009' },
      }),
    ).rejects.toThrow();
    const copies = await repo.list();
    expect(copies.map((copy) => copy.kind)).toEqual(['latest', 'daily']);
  });

  it('says why a file does not load, and stores nothing', async () => {
    const { repo } = repository();
    expect(await repo.readFile(new Uint8Array([1, 2, 3]))).toEqual({
      kind: 'failed',
      problem: 'not-a-save',
    });
    expect(await repo.list()).toEqual([]);
  });

  it('hands out a broken copy as it is, and lists it with its problem', async () => {
    const { repo, name } = repository();
    const [only] = saves(1);
    if (!only) throw new Error('a save expected');
    await repo.save(only, at(1));
    await breakRing(name);

    const latest = first(await repo.list());
    expect(latest).toMatchObject({
      kind: 'latest',
      game: null,
      problem: 'corrupt',
      savedAt: at(1),
    });
    const raw = await repo.rawFile(latest.id);
    if (!raw) throw new Error('the raw copy expected');
    expect(await decodeSaveFile(raw)).toMatchObject({ format: 'hangyavilag-save', checksum: 1 });
    expect(await repo.rawFile('daily:nope')).toBeNull();
  });

  it('opens a database of the first version (M0-11) with its ring intact', async () => {
    const name = `test-archive-${++databases}`;
    const old = new IndexedDbSaveRepository(new SaveCodec('test', MATERIALS), { name });
    const [only] = saves(1);
    if (!only) throw new Error('a save expected');
    const { record } = new SaveCodec('test', MATERIALS).encode(only, at(1));
    const v1 = await openDB(name, 1, {
      upgrade(db) {
        db.createObjectStore('saves');
        db.createObjectStore('meta');
      },
    });
    await v1.put('saves', { seq: 0, save: record }, 0);
    await v1.put('meta', { next: 1 }, 'ring');
    v1.close();

    open.push(old);
    const loaded = await old.load();
    expect(loaded.kind === 'loaded' && loaded.game).toEqual(only);
    await old.save(only, at(2));
    expect((await old.list()).map((copy) => copy.id)).toEqual([
      'ring:1',
      'ring:0',
      `daily:${localDay(at(2))}`,
    ]);
  });

  it("writes a day's copy beside the save, once the database is known too", async () => {
    const { repo, name } = repository();
    const [a, b] = saves(2);
    if (!a || !b) throw new Error('two saves expected');
    await repo.save(a, at(1)); // the first write reads what is stored
    await repo.save(b, at(2)); // this one knows it already
    const database = new SaveDatabase(name, 3, 5);
    const copies = await database.readCopies();
    await database.close();
    expect(copies.daily.map((slot) => slot.day)).toEqual(['day-0002', 'day-0001']);
  });
});

/** Gives the latest ring record a wrong checksum. */
async function breakRing(name: string): Promise<void> {
  const db = await openDB(name);
  const slots = (await db.getAll('saves')) as { seq: number; save: { checksum: number } }[];
  const latest = slots.sort((x, y) => y.seq - x.seq)[0];
  if (!latest) throw new Error('nothing stored');
  latest.save.checksum = 1;
  await db.put('saves', latest, latest.seq % 3);
  db.close();
}
