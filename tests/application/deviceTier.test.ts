import { settleQuality, tierFor } from '@application/deviceTier';
import {
  DEFAULT_DEVICE_SETTINGS,
  type DeviceSettings,
  type SettingsStore,
} from '@application/ports/SettingsStore';
import { DEVICE_SPEED } from '@content/balance/deviceSpeed';
import { describe, expect, it } from 'vitest';

const FAST = { software: false, testMs: DEVICE_SPEED.mediumMaxMs / 2 };

function storeOf(settings: Partial<DeviceSettings>) {
  let kept: DeviceSettings = { ...DEFAULT_DEVICE_SETTINGS, ...settings };
  const store: SettingsStore = {
    load: () => kept,
    save: (next) => {
      kept = next;
    },
  };
  return store;
}

describe('the quality for this machine (ADR-0150)', () => {
  it('is medium on a fast card, light on an average one, low on a slow one or without any', () => {
    expect(tierFor(FAST)).toBe('medium');
    expect(tierFor({ software: false, testMs: DEVICE_SPEED.mediumMaxMs * 1.1 })).toBe('light');
    expect(tierFor({ software: false, testMs: DEVICE_SPEED.lightMaxMs * 1.1 })).toBe('low');
    expect(tierFor({ software: false, testMs: Number.POSITIVE_INFINITY })).toBe('low');
    expect(tierFor({ ...FAST, software: true })).toBe('low');
  });

  it('is measured once and kept', () => {
    const store = storeOf({});
    let measured = 0;
    const measure = () => {
      measured++;
      return { software: true, testMs: 1 };
    };
    settleQuality(store, measure);
    settleQuality(store, measure);
    expect(measured).toBe(1);
    expect(store.load()).toMatchObject({ quality: 'low', qualityFrom: 'measured' });
  });

  it('leaves the player’s choice alone', () => {
    const store = storeOf({ quality: 'high', qualityFrom: 'player' });
    settleQuality(store, () => expect.unreachable());
    expect(store.load().quality).toBe('high');
  });
});
