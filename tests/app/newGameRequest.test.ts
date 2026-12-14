import { leaveNewGameRequest, takeNewGameRequest } from '@app/newGameRequest';
import { afterEach, describe, expect, it, vi } from 'vitest';

const CHOICE = { colonyName: 'Mohavár', queenName: 'Harmatcsepp', difficulty: 'kid' } as const;

/** The tab's session storage, kept in memory. */
function fakeStorage() {
  const items = new Map<string, string>();
  const sessionStorage = {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
  vi.stubGlobal('window', { sessionStorage });
  return items;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the new colony asked for from a running game', () => {
  it('waits for the next start, and is taken once', () => {
    fakeStorage();

    expect(leaveNewGameRequest(CHOICE)).toBe(true);
    expect(takeNewGameRequest()).toEqual(CHOICE);
    expect(takeNewGameRequest()).toBeNull();
  });

  it('is nothing when none was left', () => {
    fakeStorage();

    expect(takeNewGameRequest()).toBeNull();
  });

  it('ignores a note that is not a choice, and throws it away', () => {
    const items = fakeStorage();
    items.set('hangyavilag-new-game', '{"colonyName":"Mohavár","difficulty":"easy"}');
    expect(takeNewGameRequest()).toBeNull();
    expect(items.size).toBe(0);

    items.set('hangyavilag-new-game', 'not json');
    expect(takeNewGameRequest()).toBeNull();
  });

  it('says so when the storage refuses, instead of failing', () => {
    vi.stubGlobal('window', {
      sessionStorage: {
        setItem: () => {
          throw new Error('refused');
        },
        getItem: () => {
          throw new Error('refused');
        },
      },
    });

    expect(leaveNewGameRequest(CHOICE)).toBe(false);
    expect(takeNewGameRequest()).toBeNull();
  });
});
