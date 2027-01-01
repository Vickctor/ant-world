import { ReleaseWatch, type WatchBrowser } from '@infrastructure/offline/ReleaseWatch';
import { describe, expect, it } from 'vitest';

const OWN = { build: '0.0.0 (aaaaaaaa)', saveSchema: 83 };
const MINUTE = 60_000;

function watchOf(published: unknown) {
  const world = { published, now: 0, asked: 0, offline: false };
  const browser: WatchBrowser = {
    latest: async () => {
      world.asked++;
      if (world.offline) throw new Error('offline');
      return world.published;
    },
    now: () => world.now,
    wake: () => undefined,
  };
  return { world, watch: new ReleaseWatch(OWN, browser) };
}

describe('ReleaseWatch', () => {
  it('says nothing of the version that runs, or without a network', async () => {
    const { world, watch } = watchOf(OWN);
    await watch.look();
    expect(watch.getSnapshot().ready).toBe(false);
    world.now += 10 * MINUTE;
    world.offline = true;
    await watch.look();
    expect(watch.getSnapshot().ready).toBe(false);
  });

  it('does not take just any answer for a version', async () => {
    for (const published of [null, 'page', {}, { build: 3, saveSchema: 84 }]) {
      const { watch } = watchOf(published);
      await watch.look();
      expect(watch.getSnapshot().ready).toBe(false);
    }
  });

  it('tells of a newer version, and when its saves do not open here', async () => {
    const { world, watch } = watchOf({ ...OWN, build: 'b' });
    let told = 0;
    watch.subscribe(() => told++);
    await watch.look();
    expect(watch.getSnapshot()).toEqual({ ready: true, newSaves: false });
    world.published = { build: 'c', saveSchema: 84 };
    world.now += 10 * MINUTE;
    await watch.look();
    expect(watch.getSnapshot()).toEqual({ ready: true, newSaves: true });
    expect(told).toBe(2);
  });

  it('stays quiet once put away, until yet another version', async () => {
    const { world, watch } = watchOf({ ...OWN, build: 'b' });
    await watch.look();
    watch.dismiss();
    world.now += 10 * MINUTE;
    await watch.look();
    expect(watch.getSnapshot().ready).toBe(false);
    world.published = { ...OWN, build: 'c' };
    world.now += 10 * MINUTE;
    await watch.look();
    expect(watch.getSnapshot().ready).toBe(true);
  });

  it('does not ask again within five minutes', async () => {
    const { world, watch } = watchOf(OWN);
    await watch.look();
    world.now += 4 * MINUTE;
    await watch.look();
    expect(world.asked).toBe(1);
  });
});
