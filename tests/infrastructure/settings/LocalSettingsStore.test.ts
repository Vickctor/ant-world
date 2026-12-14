import { LocalSettingsStore } from '@infrastructure/settings/LocalSettingsStore';
import { describe, expect, it } from 'vitest';

function storage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      items.set(key, value);
    },
  };
}

describe('LocalSettingsStore', () => {
  it('keeps the quality on the device, and starts from medium', () => {
    const local = storage();
    const store = new LocalSettingsStore(local);
    expect(store.load()).toEqual({ quality: 'medium' });
    store.save({ quality: 'low' });
    expect(new LocalSettingsStore(local).load()).toEqual({ quality: 'low' });
  });

  it('falls back to the defaults on what it cannot read', () => {
    for (const text of ['{', '"high"', '{"quality":"ultra"}', 'null']) {
      expect(new LocalSettingsStore(storage({ 'hangyavilag.settings': text })).load()).toEqual({
        quality: 'medium',
      });
    }
    expect(new LocalSettingsStore(null).load()).toEqual({ quality: 'medium' });
  });

  it('lives with a storage that refuses to read or write', () => {
    const refusing = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('full');
      },
    };
    const store = new LocalSettingsStore(refusing);
    expect(store.load()).toEqual({ quality: 'medium' });
    expect(() => store.save({ quality: 'high' })).not.toThrow();
  });
});
