import { LocalProfileStore } from '@infrastructure/settings/LocalProfileStore';
import { describe, expect, it } from 'vitest';

const KEY = 'hangyavilag.profile';

function storage(text?: string) {
  const items = new Map(text === undefined ? [] : [[KEY, text]]);
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

describe('LocalProfileStore', () => {
  it('keeps the profile on the device', () => {
    const local = storage();
    new LocalProfileStore(local).save({ name: 'Viola', picture: 'queen' });
    expect(new LocalProfileStore(local).load()).toEqual({ name: 'Viola', picture: 'queen' });
  });

  it('falls back to a nameless ant on what it cannot read', () => {
    for (const text of [undefined, '{', 'null', '7', '{"name":5,"picture":"cat.jpg"}']) {
      expect(new LocalProfileStore(storage(text)).load()).toEqual({ name: '', picture: 'ant' });
    }
    expect(new LocalProfileStore(null).load()).toEqual({ name: '', picture: 'ant' });
  });

  it('lives with a storage that refuses to read or write', () => {
    const refuse = () => {
      throw new Error('denied');
    };
    const store = new LocalProfileStore({ getItem: refuse, setItem: refuse });
    expect(store.load()).toEqual({ name: '', picture: 'ant' });
    expect(() => store.save({ name: 'Viola', picture: 'ant' })).not.toThrow();
  });
});
