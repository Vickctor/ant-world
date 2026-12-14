import 'fake-indexeddb/auto';
import { epochMs } from '@domain/core/units';
import type { SaveGame } from '@domain/sim/SaveGame';
import { IndexedDbSaveRepository } from '@infrastructure/persistence/IndexedDbSaveRepository';
import { SaveCodec } from '@infrastructure/persistence/SaveCodec';
import { SaveDatabase } from '@infrastructure/persistence/SaveDatabase';
import { afterEach, describe, expect, it } from 'vitest';
import { runSteps, saveTestSimulation } from '../../support/saveFixtures';
import { MATERIALS } from '../../support/soilFixtures';

let databases = 0;
const open: IndexedDbSaveRepository[] = [];

function repository(codec = new SaveCodec('test', MATERIALS)) {
  const name = `test-saves-${++databases}`;
  const repo = new IndexedDbSaveRepository(codec, { name });
  open.push(repo);
  return { repo, name };
}

/** Saves of one game at ticks 10, 20, 30…, each a different state. */
function saves(count: number): SaveGame[] {
  const simulation = saveTestSimulation({ seed: 3 });
  return Array.from({ length: count }, () => {
    runSteps(simulation, 10);
    return simulation.save();
  });
}

afterEach(async () => {
  await Promise.all(open.splice(0).map((repo) => repo.close()));
});

describe('IndexedDbSaveRepository', () => {
  it('is empty at first, then gives back the latest save', async () => {
    const { repo } = repository();
    expect(await repo.load()).toEqual({ kind: 'empty' });
    const [first, second] = saves(2);
    if (!first || !second) throw new Error('two saves expected');
    await repo.save(first, epochMs(1));
    const report = await repo.save(second, epochMs(2));
    expect(report.bytes).toBeGreaterThan(90_000);
    const loaded = await repo.load();
    expect(loaded).toMatchObject({ kind: 'loaded', copy: 0, problems: [], savedAt: 2 });
    expect(loaded.kind === 'loaded' && loaded.game).toEqual(second);
  });

  it('keeps the latest three saves and drops older ones', async () => {
    const { name } = repository();
    const all = saves(5);
    const repo = new IndexedDbSaveRepository(new SaveCodec('test', MATERIALS), { name });
    open.push(repo);
    for (const [i, game] of all.entries()) {
      await repo.save(game, epochMs(i));
    }
    const slots = await new SaveDatabase(name, 3).readAll();
    expect(slots.map((slot) => slot.seq)).toEqual([4, 3, 2]);
  });

  it('falls back to an older copy when the latest is damaged', async () => {
    const { repo, name } = repository();
    const [older, latest] = saves(2);
    if (!older || !latest) throw new Error('two saves expected');
    await repo.save(older, epochMs(1));
    await repo.save(latest, epochMs(2));
    await damageLatest(name);

    const loaded = await repo.load();
    expect(loaded).toMatchObject({ kind: 'loaded', copy: 1, problems: ['corrupt'] });
    expect(loaded.kind === 'loaded' && loaded.game).toEqual(older);
  });

  it('refuses to load anything when the latest save comes from a newer version', async () => {
    const { name } = repository();
    const newer = new IndexedDbSaveRepository(new SaveCodec('99', MATERIALS, [], 99), { name });
    open.push(newer);
    const [older, latest] = saves(2);
    if (!older || !latest) throw new Error('two saves expected');
    await newer.save(older, epochMs(1));
    const current = new IndexedDbSaveRepository(new SaveCodec('1', MATERIALS), { name });
    open.push(current);
    await current.save(latest, epochMs(2)); // an older copy that this build can read…
    await newer.save(latest, epochMs(3)); // …but the latest is newer than this build

    expect(await current.load()).toEqual({ kind: 'failed', problems: ['newer'] });
  });

  it('fails without loading when no copy is usable', async () => {
    const { repo, name } = repository();
    const [only] = saves(1);
    if (!only) throw new Error('a save expected');
    await repo.save(only, epochMs(1));
    await damageLatest(name);
    expect(await repo.load()).toEqual({ kind: 'failed', problems: ['corrupt'] });
  });
});

/** Flips one soil cell of the latest stored save without fixing its checksum. */
async function damageLatest(name: string): Promise<void> {
  const database = new SaveDatabase(name, 3);
  const [latest] = await database.readAll();
  if (!latest) throw new Error('nothing stored');
  const save = latest.save as { game: { world: { nest: { materials: Uint8Array } } } };
  const materials = save.game.world.nest.materials;
  materials[0] = ((materials[0] ?? 0) + 1) % MATERIALS.count;
  // Written back in the latest slot: same sequence number, same place in the ring.
  const request = indexedDB.open(name);
  await new Promise<void>((resolve, reject) => {
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('saves', 'readwrite');
      tx.objectStore('saves').put(latest, latest.seq % 3);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    };
    request.onerror = () => reject(request.error);
  });
  await database.close();
}
