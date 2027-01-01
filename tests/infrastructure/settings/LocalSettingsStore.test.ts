import { LocalSettingsStore } from '@infrastructure/settings/LocalSettingsStore';
import { describe, expect, it } from 'vitest';

const REST = {
  music: 0.6,
  effects: 0.7,
  muted: false,
  calmMotion: false,
  sparing: true,
  halfRate: false,
  chamberSigns: false,
  textSize: 'normal',
  textLevel: 'auto',
  captions: false,
  forestNewsRead: false,
  guide: null,
  guideSeen: false,
} as const;
const SOUND = { ...REST, qualityFrom: 'default' } as const;
const CHOSEN = { ...REST, qualityFrom: 'player' } as const;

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
    expect(store.load()).toEqual({ quality: 'medium', notes: true, crewUnit: 'count', ...SOUND });
    store.save({ quality: 'low', notes: false, crewUnit: 'count', ...CHOSEN });
    expect(new LocalSettingsStore(local).load()).toEqual({
      quality: 'low',
      notes: false,
      crewUnit: 'count',
      ...CHOSEN,
    });
  });

  it('gives a setting saved before the notes (M1-12) the notes on', () => {
    const local = storage({ 'hangyavilag.settings': '{"quality":"high"}' });
    expect(new LocalSettingsStore(local).load()).toEqual({
      quality: 'high',
      notes: true,
      crewUnit: 'count',
      ...CHOSEN,
    });
  });

  it('falls back to the defaults on what it cannot read', () => {
    for (const text of ['{', '"high"', '{"quality":"ultra","notes":"no"}', 'null']) {
      expect(new LocalSettingsStore(storage({ 'hangyavilag.settings': text })).load()).toEqual({
        quality: 'medium',
        notes: true,
        crewUnit: 'count',
        ...SOUND,
      });
    }
    expect(new LocalSettingsStore(null).load()).toEqual({
      quality: 'medium',
      notes: true,
      crewUnit: 'count',
      ...SOUND,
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
    expect(store.load()).toEqual({ quality: 'medium', notes: true, crewUnit: 'count', ...SOUND });
    expect(() =>
      store.save({ quality: 'high', notes: true, crewUnit: 'count', ...SOUND }),
    ).not.toThrow();
    // It lasts for this session.
    expect(store.load().quality).toBe('high');
  });

  it('keeps the sound volumes (M5-01) and drops ones out of range', () => {
    const local = storage({
      'hangyavilag.settings': '{"music":0.25,"effects":2,"muted":true}',
    });
    expect(new LocalSettingsStore(local).load()).toMatchObject({
      music: 0.25,
      effects: 0.7,
      muted: true,
    });
  });

  it('takes an old medium for the default, and any other old tier for a choice (ADR-0150)', () => {
    const from = (text: string) =>
      new LocalSettingsStore(storage({ 'hangyavilag.settings': text })).load().qualityFrom;
    expect(from('{"quality":"medium"}')).toBe('default');
    expect(from('{"quality":"low"}')).toBe('player');
    expect(from('{"quality":"medium","qualityFrom":"player"}')).toBe('player');
    expect(from('{"quality":"low","qualityFrom":"measured"}')).toBe('measured');
  });

  it('takes the device’s wish for less motion until the player says otherwise (M11-03)', () => {
    const local = storage();
    const store = new LocalSettingsStore(local, true);
    expect(store.load().calmMotion).toBe(true);
    store.save({ ...store.load(), calmMotion: false });
    expect(new LocalSettingsStore(local, true).load().calmMotion).toBe(false);
  });

  it('keeps how the player reads and hears (M11-03), and drops what it does not know', () => {
    const local = storage();
    const store = new LocalSettingsStore(local);
    const reading = { textSize: 'largest', textLevel: 'simple', captions: true } as const;
    store.save({ ...store.load(), ...reading });
    expect(new LocalSettingsStore(local).load()).toMatchObject(reading);
    const odd = storage({ 'hangyavilag.settings': '{"textSize":"huge","textLevel":3}' });
    expect(new LocalSettingsStore(odd).load()).toMatchObject({
      textSize: 'normal',
      textLevel: 'auto',
    });
  });
});
