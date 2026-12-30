import {
  CREW_UNITS,
  DEFAULT_DEVICE_SETTINGS,
  type DeviceSettings,
  isQualityTier,
  QUALITY_SOURCES,
  type QualitySource,
  type QualityTier,
  type SettingsStore,
} from '@application/ports/SettingsStore';

const KEY = 'hangyavilag.settings';

/** The part of the browser's storage the store needs; tests pass a map. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * The device's settings in the browser's local storage (M1-12), as JSON under one key. What is
 * missing or unreadable falls back to the defaults; a storage that refuses to write (private
 * mode, full) keeps the setting for this session only.
 */
export class LocalSettingsStore implements SettingsStore {
  readonly #storage: KeyValueStorage | null;
  /** What could not be written, for this session. */
  #unwritten: DeviceSettings | null = null;

  constructor(storage: KeyValueStorage | null) {
    this.#storage = storage;
  }

  load(): DeviceSettings {
    if (this.#unwritten) return this.#unwritten;
    let raw: unknown = null;
    try {
      const text = this.#storage?.getItem(KEY) ?? null;
      raw = text === null ? null : JSON.parse(text);
    } catch {
      raw = null;
    }
    const saved = raw as Partial<Record<keyof DeviceSettings, unknown>> | null;
    const notes = saved?.notes;
    const muted = saved?.muted;
    const calm = saved?.calmMotion;
    const forestNews = saved?.forestNewsRead;
    return {
      ...qualityOf(saved?.quality, saved?.qualityFrom),
      notes: typeof notes === 'boolean' ? notes : DEFAULT_DEVICE_SETTINGS.notes,
      crewUnit:
        CREW_UNITS.find((unit) => unit === saved?.crewUnit) ?? DEFAULT_DEVICE_SETTINGS.crewUnit,
      music: level(saved?.music, DEFAULT_DEVICE_SETTINGS.music),
      effects: level(saved?.effects, DEFAULT_DEVICE_SETTINGS.effects),
      muted: typeof muted === 'boolean' ? muted : DEFAULT_DEVICE_SETTINGS.muted,
      calmMotion: typeof calm === 'boolean' ? calm : DEFAULT_DEVICE_SETTINGS.calmMotion,
      sparing: saved?.sparing !== false,
      halfRate: saved?.halfRate === true,
      chamberSigns: saved?.chamberSigns === true,
      forestNewsRead: forestNews === true,
    };
  }

  save(settings: DeviceSettings): void {
    this.#unwritten = null;
    try {
      if (!this.#storage) throw new Error('no storage');
      this.#storage.setItem(KEY, JSON.stringify(settings));
    } catch {
      // Private mode or a full storage: the setting lasts until the tab closes.
      this.#unwritten = settings;
    }
  }
}

/**
 * The quality and where it comes from. Settings from before ADR-0150 do not tell: there the
 * medium tier may be the old default, anything else was the player's choice.
 */
function qualityOf(
  quality: unknown,
  from: unknown,
): { quality: QualityTier; qualityFrom: QualitySource } {
  if (!isQualityTier(quality)) {
    return { quality: DEFAULT_DEVICE_SETTINGS.quality, qualityFrom: 'default' };
  }
  const known = QUALITY_SOURCES.find((source) => source === from);
  const old = quality === DEFAULT_DEVICE_SETTINGS.quality ? 'default' : 'player';
  return { quality, qualityFrom: known ?? old };
}

/** A volume between 0 and 1, or the default. */
function level(value: unknown, fallback: number): number {
  return typeof value === 'number' && value >= 0 && value <= 1 ? value : fallback;
}
