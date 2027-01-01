import { AUDIO_BALANCE } from '@content/balance/audio';
import type { GuideTrack } from '@content/guide';

/** How much the 3D view draws (docs/ASSETS.md "Minőségi fokozatok"). */
export const QUALITY_TIERS = ['low', 'light', 'medium', 'high'] as const;
export type QualityTier = (typeof QUALITY_TIERS)[number];

export function isQualityTier(value: unknown): value is QualityTier {
  return typeof value === 'string' && (QUALITY_TIERS as readonly string[]).includes(value);
}

/**
 * Where the quality comes from (ADR-0150): nobody looked yet, this machine was measured, or the
 * player chose it. Only the last one stays whatever happens.
 */
export const QUALITY_SOURCES = ['default', 'measured', 'player'] as const;
export type QualitySource = (typeof QUALITY_SOURCES)[number];

/** How the work split is set (MS-01c): by the ant with arrows, or in percent with sliders. */
export const CREW_UNITS = ['count', 'percent'] as const;
export type CrewUnit = (typeof CREW_UNITS)[number];

/** How big the letters are (M11-03, ADR-0186); the page's own sizes times `TEXT_SCALE`. */
export const TEXT_SIZES = ['normal', 'large', 'largest'] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

/** How the texts tell of things: by the colony's mode (simply in kid mode), or as the player chose. */
export const TEXT_LEVELS = ['auto', 'simple', 'full'] as const;
export type TextLevel = (typeof TEXT_LEVELS)[number];

/** The open note of the guided introduction (M11-01): its track, and which of it, from 0. */
export interface GuideProgress {
  readonly track: GuideTrack;
  readonly note: number;
}

/**
 * This device's settings (M1-12): what suits the machine, not the colony, so they stay on the
 * device and out of the save. The colony's settings (whether the ants follow the time of day)
 * are commands and go into the save.
 */
export interface DeviceSettings {
  readonly quality: QualityTier;
  readonly qualityFrom: QualitySource;
  /** Whether the journal offers decision notes (M2-06b). */
  readonly notes: boolean;
  /** What sets the work split (MS-01c); the model counts whole workers either way. */
  readonly crewUnit: CrewUnit;
  /** The sound's volumes, 0 … 1, and the mute over both (M5-01). */
  readonly music: number;
  readonly effects: number;
  readonly muted: boolean;
  /** Fewer moving things (M5-02): no sparkles, dust or stamp press. */
  readonly calmMotion: boolean;
  readonly textSize: TextSize;
  readonly textLevel: TextLevel;
  /** A line on the screen for each of the danger and success sounds (M11-03). */
  readonly captions: boolean;
  /** The picture spares the machine (ADR-0120): at most 60 frames a second, fewer in a pause. */
  readonly sparing: boolean;
  /** Half the frames, evenly: about 30 a second (ADR-0154). */
  readonly halfRate: boolean;
  /** A sign over every chamber of the nest, not only the picked one (ADR-0168). */
  readonly chamberSigns: boolean;
  /** Whether the player was told that the garden grew into a forest (M7-02c3). */
  readonly forestNewsRead: boolean;
  /** The guided introduction (M11-01): the open note, and whether it was read or put away. */
  readonly guide: GuideProgress | null;
  readonly guideSeen: boolean;
}

export const DEFAULT_DEVICE_SETTINGS: DeviceSettings = {
  quality: 'medium',
  qualityFrom: 'default',
  notes: true,
  crewUnit: 'count',
  ...AUDIO_BALANCE.volumes,
  calmMotion: false,
  textSize: 'normal',
  textLevel: 'auto',
  captions: false,
  sparing: true,
  halfRate: false,
  chamberSigns: false,
  forestNewsRead: false,
  guide: null,
  guideSeen: false,
};

/** Where the device's settings are kept (port; the browser keeps them in its local storage). */
export interface SettingsStore {
  /** The saved settings, or the defaults for what is missing or unreadable. */
  load(): DeviceSettings;
  save(settings: DeviceSettings): void;
}
