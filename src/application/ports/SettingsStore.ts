/** How much the 3D view draws (docs/ASSETS.md "Minőségi fokozatok"). */
export const QUALITY_TIERS = ['low', 'medium', 'high'] as const;
export type QualityTier = (typeof QUALITY_TIERS)[number];

export function isQualityTier(value: unknown): value is QualityTier {
  return typeof value === 'string' && (QUALITY_TIERS as readonly string[]).includes(value);
}

/** How the colony's page writes the workers of a work (MS-01b): a number, or percent of all. */
export const CREW_UNITS = ['count', 'percent'] as const;
export type CrewUnit = (typeof CREW_UNITS)[number];

/**
 * This device's settings (M1-12): what suits the machine, not the colony, so they stay on the
 * device and out of the save. The colony's settings (whether the ants follow the time of day)
 * are commands and go into the save.
 */
export interface DeviceSettings {
  readonly quality: QualityTier;
  /** Whether the journal offers decision notes (M2-06b). */
  readonly notes: boolean;
  /** How the work split is written (MS-01b); it is set in whole workers either way. */
  readonly crewUnit: CrewUnit;
}

export const DEFAULT_DEVICE_SETTINGS: DeviceSettings = {
  quality: 'medium',
  notes: true,
  crewUnit: 'count',
};

/** Where the device's settings are kept (port; the browser keeps them in its local storage). */
export interface SettingsStore {
  /** The saved settings, or the defaults for what is missing or unreadable. */
  load(): DeviceSettings;
  save(settings: DeviceSettings): void;
}
