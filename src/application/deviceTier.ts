import { DEVICE_SPEED } from '@content/balance/deviceSpeed';
import type { DeviceSettings, QualityTier, SettingsStore } from './ports/SettingsStore';

/** What a short test told of the machine's graphics (ADR-0150). */
export interface GraphicsSpeed {
  /** The browser draws with the processor: no graphics card, or its use is switched off. */
  readonly software: boolean;
  /** One test picture's time (ms); infinite where it could not be drawn. */
  readonly testMs: number;
}

/** The tier a machine this fast starts with. The high one is only ever the player's choice. */
export function tierFor({ software, testMs }: GraphicsSpeed): QualityTier {
  if (software || testMs > DEVICE_SPEED.lightMaxMs) return 'low';
  return testMs <= DEVICE_SPEED.mediumMaxMs ? 'medium' : 'light';
}

/**
 * Before the 3D view is built: picks the quality by `measure` on the first start here, and keeps
 * it. What the player chose, or an earlier start measured, stays.
 */
export function settleQuality(store: SettingsStore, measure: () => GraphicsSpeed): DeviceSettings {
  const settings = store.load();
  if (settings.qualityFrom !== 'default') return settings;
  const measured = { ...settings, quality: tierFor(measure()), qualityFrom: 'measured' } as const;
  store.save(measured);
  return measured;
}
