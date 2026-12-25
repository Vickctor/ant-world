import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import type { PlaceFrames } from './loop/FrameLog';
import type { MachineInfo } from './ports/Machine';
import type { QualityTier } from './ports/SettingsStore';

/** What goes with the player's words in a report of a problem (ADR-0156). */
export interface FeedbackFacts {
  readonly build: string;
  readonly machine: MachineInfo;
  /** The graphics API the 3D view runs on; null without one. */
  readonly backend: string | null;
  readonly quality: QualityTier;
  /** The game picked the quality, and draws simpler than that now. */
  readonly automatic: boolean;
  readonly eased: boolean;
  readonly halfRate: boolean;
  readonly frames: readonly PlaceFrames[];
  readonly colonyDay: number;
  readonly difficulty: DifficultyId;
  readonly ants: number;
  readonly speed: number;
}
