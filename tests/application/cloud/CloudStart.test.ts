import { CloudStart, type ColonyOffer, type StartOffer } from '@application/cloud/CloudStart';
import type { CloudAccount } from '@application/ports/CloudAccountStore';
import { DEFAULT_PROFILE } from '@application/ports/ProfileStore';
import type { FileResult, Replacement, TimedSave } from '@application/ports/SaveArchive';
import { epochMs } from '@domain/core/units';
import type { SaveGame } from '@domain/sim/SaveGame';
import { describe, expect, it, vi } from 'vitest';
import { FakeCloud, MemoryAccounts, signedIn } from '../../support/fakeCloud';

const LOCAL: TimedSave = { game: { tag: 'local' } as unknown as SaveGame, savedAt: epochMs(500) };
const THEIRS: TimedSave = { game: { tag: 'cloud' } as unknown as SaveGame, savedAt: epochMs(400) };

/** The laptop's start; the tablet has sent `sent` saves, the last at 400. */
function laptop(account: Partial<CloudAccount> | null, sent = 1) {
  const cloud = new FakeCloud();
  const accounts = new MemoryAccounts(account && signedIn('laptop', account));
  const archive = {
    readFile: vi.fn(async (): Promise<FileResult> => ({ kind: 'read', save: THEIRS })),
    replace: vi.fn(async (_change: Replacement) => {}),
  };
  const tablet = cloud.vaultOf({ device: 'tablet' });
  const fill = async () => {
    for (let i = 0; i < sent; i++) {
      const save = { file: new Uint8Array([i]), profile: { ...DEFAULT_PROFILE, name: 'Viola' } };
      await tablet.upload(save, { baseRevision: i, savedAt: 400, keepBase: false });
    }
    await tablet.release();
  };
  const onError = vi.fn();
  const start = new CloudStart({ openVault: cloud.vaultOf, accounts, archive, onError });
  return { cloud, accounts, archive, start, fill };
}

const colony = (offer: StartOffer) => offer as ColonyOffer;

describe('CloudStart', () => {
  it('goes on with the colony here when signed out, without asking anyone', async () => {
    const { start, cloud, accounts } = laptop(null);
    cloud.problem = 'server';
    const offer = await start.check(LOCAL);
    expect(offer).toEqual({ kind: 'local', elsewhere: false, problem: null, over: null });
    expect(await start.accept(colony(offer), LOCAL)).toBe(true);
    expect(accounts.account).toBeNull();
  });

  it('goes on with the colony here while no other device sent one', async () => {
    const { start, fill, cloud } = laptop({ revision: 1 });
    await fill();
    const offer = await start.check(LOCAL);
    expect(offer).toMatchObject({ kind: 'local', problem: null });
    await start.accept(colony(offer), LOCAL);
    expect(cloud.playing).toBe('laptop');
  });

  it("takes the cloud's on a device that has just signed in, and puts its own aside", async () => {
    const { start, fill, archive, accounts } = laptop({ revision: 0 });
    await fill();
    const offer = await start.check({ ...LOCAL, savedAt: epochMs(9_999) });
    expect(offer).toMatchObject({ kind: 'cloud', keepLocal: true, profile: { name: 'Viola' } });
    expect(archive.replace).not.toHaveBeenCalled();
    expect(await start.accept(colony(offer), LOCAL)).toBe(true);
    expect(archive.replace).toHaveBeenCalledWith({ cause: 'cloud', current: LOCAL, next: THEIRS });
    expect(accounts.account?.revision).toBe(1);
  });

  it("takes the cloud's when another device played since, over the older one here", async () => {
    const { start, fill, archive } = laptop({ revision: 1 }, 2);
    await fill();
    const offer = await start.check(LOCAL);
    expect(offer).toMatchObject({ kind: 'cloud', keepLocal: false });
    await start.accept(colony(offer), LOCAL);
    expect(archive.replace).toHaveBeenCalledWith({ cause: 'cloud', current: null, next: THEIRS });
  });

  it('goes on with what was played here later without a network, and keeps the other', async () => {
    const { start, fill, archive, accounts } = laptop({ revision: 1, offlinePlayedAt: 450 }, 2);
    await fill();
    const offer = await start.check(LOCAL);
    expect(offer).toMatchObject({ kind: 'local', over: { revision: 2 } });
    await start.accept(colony(offer), LOCAL);
    expect(archive.replace).not.toHaveBeenCalled();
    expect(accounts.account).toMatchObject({ revision: 2, keepBase: true });
  });

  it('keeps what was played here without a network when the other device played later', async () => {
    const { start, fill } = laptop({ revision: 1, offlinePlayedAt: 399 }, 2);
    await fill();
    expect(await start.check(LOCAL)).toMatchObject({ kind: 'cloud', keepLocal: true });
  });

  it('goes on here without a network, and settles nothing', async () => {
    const { start, cloud, accounts } = laptop({ revision: 3 });
    cloud.problem = 'offline';
    const offer = await start.check(LOCAL);
    expect(offer).toMatchObject({ kind: 'local', problem: 'offline' });
    expect(await start.accept(colony(offer), LOCAL)).toBe(true);
    expect(accounts.account?.revision).toBe(3);
  });

  it('takes the turn over only if the player saw that another device plays', async () => {
    const { start, fill, cloud } = laptop({ revision: 1 });
    await fill();
    const seen = await start.check(LOCAL);
    cloud.playing = 'tablet';
    expect(await start.accept(colony(seen), LOCAL)).toBe(false);
    const again = await start.check(LOCAL);
    expect(again).toMatchObject({ kind: 'local', elsewhere: true });
    expect(await start.accept(colony(again), LOCAL)).toBe(true);
    expect(cloud.playing).toBe('laptop');
  });

  it('asks for a newer game when a newer one wrote the save, and tells of a broken one', async () => {
    const { start, fill, archive } = laptop({ revision: 0 });
    await fill();
    archive.readFile.mockResolvedValueOnce({ kind: 'failed', problem: 'newer' });
    expect(await start.check(LOCAL)).toEqual({ kind: 'update' });
    archive.readFile.mockResolvedValueOnce({ kind: 'failed', problem: 'corrupt' });
    expect(await start.check(LOCAL)).toMatchObject({ kind: 'local', problem: 'unreadable' });
  });

  it('changes no account when the colony could not be stored', async () => {
    const { start, fill, archive, accounts } = laptop({ revision: 0 });
    await fill();
    archive.replace.mockRejectedValueOnce(new Error('quota'));
    const offer = await start.check(LOCAL);
    await expect(start.accept(colony(offer), LOCAL)).rejects.toThrow('quota');
    expect(accounts.account?.revision).toBe(0);
  });
});
