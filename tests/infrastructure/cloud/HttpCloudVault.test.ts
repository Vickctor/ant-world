import { DEFAULT_PROFILE } from '@application/ports/ProfileStore';
import { HttpCloudVault } from '@infrastructure/cloud/HttpCloudVault';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FakeClock } from '../../support/fakePlatform';

const KEYS = {
  server: 'https://saves.example/ants',
  secret: 'A'.repeat(43),
  device: 'd'.repeat(32),
};
const SAVE = { file: new Uint8Array([1, 2, 3]), profile: DEFAULT_PROFILE };
const OPTIONS = { baseRevision: 4, savedAt: 1_000, keepBase: false };

/** Answers every request in turn; the server's clock is five seconds ahead. */
function serverAnswers(...answers: (Response | Error)[]) {
  const clock = new FakeClock();
  const asked: { url: string; init: RequestInit & { headers: Record<string, string> } }[] = [];
  vi.stubGlobal('fetch', async (url: string, init: never) => {
    asked.push({ url, init });
    const answer = answers.shift() ?? new Error('no answer');
    if (answer instanceof Error) throw answer;
    return answer;
  });
  return { asked, vault: new HttpCloudVault(KEYS, clock), now: clock.wall + 5_000 };
}

const head = (savedAt: number) => ({ revision: 5, savedAt, device: 'e'.repeat(32), bytes: 9 });
const json = (data: unknown, status = 200) => Response.json(data, { status });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('HttpCloudVault', () => {
  it("tells times by this machine's clock", async () => {
    const { vault, now, asked } = serverAnswers(
      json({ head: head(6_000), playingElsewhere: true, now: 1_800_000_005_000 }),
    );
    expect(now).toBe(1_800_000_005_000);
    expect(await vault.state()).toEqual({
      head: { revision: 5, savedAt: 1_000, device: 'e'.repeat(32) },
      playingElsewhere: true,
    });
    expect(asked[0]?.url).toBe('https://saves.example/ants/v1/vault');
    expect(asked[0]?.init.headers.Authorization).toMatch(/^Bearer [\w-]{43}$/);
    expect(asked[0]?.init.headers.Authorization).not.toContain(KEYS.secret);
  });

  it("learns the server's clock before the first upload", async () => {
    const now = 1_800_000_005_000;
    const { vault, asked } = serverAnswers(
      json({ head: null, playingElsewhere: false, now }),
      json({ head: head(6_000), now }),
    );
    expect(await vault.upload(SAVE, OPTIONS)).toMatchObject({ revision: 5, savedAt: 1_000 });
    expect(asked[1]?.init.headers).toMatchObject({ 'X-Base-Revision': '4', 'X-Saved-At': '6000' });
    expect(asked[1]?.init.headers).not.toHaveProperty('X-Pin-Base');
  });

  it('says why something did not go through', async () => {
    const { vault } = serverAnswers(
      new TypeError('Failed to fetch'),
      json({ error: 'no-such-vault' }, 401),
      json({ error: 'playing-elsewhere' }, 423),
      new Response('<h1>Bad gateway</h1>', { status: 502 }),
      new Response('<h1>Welcome</h1>'),
    );
    await expect(vault.state()).rejects.toMatchObject({ problem: 'offline' });
    await expect(vault.state()).rejects.toMatchObject({ problem: 'signed-out' });
    await expect(vault.lease(false)).rejects.toMatchObject({ problem: 'playing-elsewhere' });
    await expect(vault.state()).rejects.toMatchObject({ problem: 'server' });
    await expect(vault.state()).rejects.toMatchObject({ problem: 'offline' });
  });
});
