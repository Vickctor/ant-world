import { CloudSync } from '@application/cloud/CloudSync';
import { DEFAULT_PROFILE } from '@application/ports/ProfileStore';
import type { SavedFile } from '@application/ports/SaveArchive';
import { describe, expect, it, vi } from 'vitest';
import { FakeCloud, MemoryAccounts, signedIn } from '../../support/fakeCloud';
import { FakeClock } from '../../support/fakePlatform';

/** A device with a running game, whose newest save the test sets. */
function device(name: string, cloud = new FakeCloud()) {
  const accounts = new MemoryAccounts(signedIn(name));
  const game: { saved: SavedFile | null } = { saved: { file: new Uint8Array([1]), savedAt: 100 } };
  const onTaken = vi.fn();
  const onError = vi.fn();
  const sync = new CloudSync({
    ...{ accounts, onTaken, onError, clock: new FakeClock(), everyMs: 1_000, firstMs: 100 },
    vault: cloud.vaultOf({ device: name }),
    newestFile: async () => game.saved,
    profile: () => ({ ...DEFAULT_PROFILE, name: 'Viola' }),
  });
  const play = (savedAt: number) => {
    sync.touch();
    game.saved = { file: new Uint8Array([savedAt % 256]), savedAt };
  };
  return { cloud, accounts, game, onTaken, onError, sync, play };
}

describe('CloudSync', () => {
  it('sends the colony up soon after the start, then once a period', async () => {
    const { cloud, sync, play, accounts } = device('laptop');
    for (const at of [0, 50, 99]) sync.onFrame(at);
    await sync.show();
    expect(cloud.saves).toHaveLength(0);
    sync.onFrame(100);
    await sync.show();
    expect(cloud.saves).toMatchObject([{ savedAt: 100, profile: { name: 'Viola' } }]);
    play(200);
    sync.onFrame(1_099);
    await sync.show();
    expect(cloud.saves).toHaveLength(1);
    sync.onFrame(1_100);
    await sync.show();
    expect(cloud.saves).toMatchObject([{ baseRevision: 0 }, { baseRevision: 1, savedAt: 200 }]);
    expect(accounts.account?.revision).toBe(2);
    expect(sync.status).toBe('saved');
    expect(sync.uploadedAt).toBe(200);
  });

  it('does not send the same save twice, but keeps its turn', async () => {
    const { cloud, sync } = device('laptop');
    await sync.sync();
    cloud.playing = null;
    await sync.sync();
    expect(cloud.saves).toHaveLength(1);
    expect(cloud.playing).toBe('laptop');
  });

  it('sends the colony and gives the turn back when the page is hidden', async () => {
    const { cloud, sync } = device('laptop');
    await sync.hide();
    expect(cloud.saves).toHaveLength(1);
    expect(cloud.playing).toBeNull();
    await sync.show();
    expect(cloud.playing).toBe('laptop');
  });

  it('ends the game when another device took the turn', async () => {
    const { cloud, sync, onTaken, play } = device('laptop');
    await sync.sync();
    cloud.playing = 'tablet';
    play(200);
    await sync.sync();
    expect(onTaken).toHaveBeenCalledTimes(1);
    expect(sync.status).toBe('taken');
    await sync.sync();
    expect(cloud.saves).toHaveLength(1);
    expect(cloud.playing).toBe('tablet');
  });

  it('ends the game when it comes back and the colony went on elsewhere meanwhile', async () => {
    const { cloud, sync, onTaken } = device('laptop');
    await sync.hide();
    const tablet = cloud.vaultOf({ device: 'tablet' });
    const save = { file: new Uint8Array([9]), profile: DEFAULT_PROFILE };
    await tablet.upload(save, { baseRevision: 1, savedAt: 300, keepBase: false });
    await tablet.release();
    await sync.show();
    expect(onTaken).toHaveBeenCalledTimes(1);
    // It does not hold the turn it cannot use.
    await Promise.resolve();
    expect(cloud.playing).toBeNull();
  });

  it('goes on after an answer was lost on the way: the save on top is its own', async () => {
    const { cloud, sync, onTaken, play, accounts } = device('laptop');
    cloud.loseAnswer = true;
    await sync.sync();
    expect(accounts.account?.revision).toBe(0);
    play(200);
    await sync.sync();
    expect(accounts.account?.revision).toBe(1);
    await sync.sync();
    expect(cloud.saves).toHaveLength(2);
    expect(onTaken).not.toHaveBeenCalled();
  });

  it('notes what was played without a network, and forgets it once it went up', async () => {
    const { cloud, sync, play, accounts, onError } = device('laptop');
    await sync.sync();
    cloud.problem = 'offline';
    play(200);
    await sync.sync();
    expect(sync.status).toBe('offline');
    expect(accounts.account?.offlinePlayedAt).toBe(200);
    cloud.problem = null;
    await sync.sync();
    expect(accounts.account?.offlinePlayedAt).toBeNull();
    expect(onError).not.toHaveBeenCalled();
  });

  it('does not count time that only passed as playing', async () => {
    const { cloud, sync, game, accounts } = device('laptop');
    cloud.problem = 'server';
    game.saved = { file: new Uint8Array([2]), savedAt: 900 };
    await sync.sync();
    expect(accounts.account?.offlinePlayedAt).toBeNull();
  });

  it('sends nothing after signing out, and does not sign in again', async () => {
    const { cloud, sync, accounts } = device('laptop');
    const sending = sync.sync();
    accounts.save(null);
    sync.stop();
    await sending;
    await sync.sync();
    expect(cloud.saves.length).toBeLessThanOrEqual(1);
    expect(accounts.account).toBeNull();
    expect(sync.status).toBe('off');
  });

  it('tells when the copies were deleted elsewhere, and the game goes on', async () => {
    const { cloud, sync, onTaken } = device('laptop');
    cloud.exists = false;
    await sync.sync();
    expect(sync.status).toBe('signed-out');
    expect(onTaken).not.toHaveBeenCalled();
  });
});
