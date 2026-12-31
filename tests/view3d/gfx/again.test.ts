import { again, download, NoSuchFile } from '@view3d/gfx/again';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('downloads', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('are tried again after a cut in the network', async () => {
    const load = vi.fn().mockRejectedValueOnce(new TypeError('reset')).mockResolvedValue('file');
    const got = again(load);
    await vi.runAllTimersAsync();
    expect(await got).toBe('file');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('end with the last error when the network stays away', async () => {
    const load = vi.fn().mockRejectedValue(new TypeError('reset'));
    const got = expect(again(load, [1, 1])).rejects.toThrow('reset');
    await vi.runAllTimersAsync();
    await got;
    expect(load).toHaveBeenCalledTimes(3);
  });

  it('do not ask twice for a file that is not there', async () => {
    const ask = vi.fn().mockResolvedValue(new Response('', { status: 404 }));
    vi.stubGlobal('fetch', ask);
    await expect(download('/none', (response) => response.text())).rejects.toThrow(NoSuchFile);
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('are read again when the cut comes in the middle of the file', async () => {
    vi.stubGlobal('fetch', async () => new Response('whole'));
    const read = vi.fn((response: Response) => response.text());
    read.mockRejectedValueOnce(new TypeError('cut'));
    const got = download('/file', read);
    await vi.runAllTimersAsync();
    expect(await got).toBe('whole');
  });
});
