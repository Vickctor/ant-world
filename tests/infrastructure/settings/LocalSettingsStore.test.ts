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
  it('keeps the quality and the notes on the device, and starts from medium with notes', () => {
    const local = storage();
    const store = new LocalSettingsStore(local);
    expect(store.load()).toEqual({ quality: 'medium', notes: true, crewUnit: 'count' });
    store.save({ quality: 'low', notes: false, crewUnit: 'count' });
    expect(new LocalSettingsStore(local).load()).toEqual({
      quality: 'low',
      notes: false,
      crewUnit: 'count',
    });
  });

  it('gives a setting saved before the notes (M1-12) the notes on', () => {
    const local = storage({ 'hangyavilag.settings': '{"quality":"high"}' });
    expect(new LocalSettingsStore(local).load()).toEqual({
      quality: 'high',
      notes: true,
      crewUnit: 'count',
    });
  });

  it('falls back to the defaults on what it cannot read', () => {
    for (const text of ['{', '"high"', '{"quality":"ultra","notes":"no"}', 'null']) {
      expect(new LocalSettingsStore(storage({ 'hangyavilag.settings': text })).load()).toEqual({
        quality: 'medium',
        notes: true,
        crewUnit: 'count',
      });
    }
    expect(new LocalSettingsStore(null).load()).toEqual({
      quality: 'medium',
      notes: true,
      crewUnit: 'count',
    });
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
    expect(store.load()).toEqual({ quality: 'medium', notes: true, crewUnit: 'count' });
    expect(() => store.save({ quality: 'high', notes: true, crewUnit: 'count' })).not.toThrow();
  });
});
