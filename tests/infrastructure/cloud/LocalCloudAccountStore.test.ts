import { LocalCloudAccountStore } from '@infrastructure/cloud/LocalCloudAccountStore';
import { describe, expect, it } from 'vitest';
import { signedIn } from '../../support/fakeCloud';

function storage(first: string | null = null) {
  let value = first;
  return {
    getItem: () => value,
    setItem: (_key: string, next: string) => {
      value = next;
    },
  };
}

describe('LocalCloudAccountStore', () => {
  it('keeps the sign-in until signing out', () => {
    const store = new LocalCloudAccountStore(storage());
    const account = signedIn('laptop', { revision: 7, offlinePlayedAt: 5, keepBase: true });
    expect(store.load()).toBeNull();
    expect(store.save(account)).toBe(true);
    expect(store.load()).toEqual(account);
    store.save(null);
    expect(store.load()).toBeNull();
  });

  it('counts a damaged one, or a browser that keeps nothing, as signed out', () => {
    expect(new LocalCloudAccountStore(storage('{oops')).load()).toBeNull();
    expect(new LocalCloudAccountStore(storage('{"server":1}')).load()).toBeNull();
    const none = new LocalCloudAccountStore(null);
    expect(none.load()).toBeNull();
    expect(none.save(signedIn('laptop'))).toBe(false);
  });
});
