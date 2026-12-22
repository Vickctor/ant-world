import type { QualityTier } from '@application/ports/SettingsStore';
import type { CinematicOptions } from '../gfx/realistic/CinematicPipeline';

/** What a quality level of the realistic sample draws. */
export interface SampleQuality extends CinematicOptions {
  /** Scales the ground's grid and the number of loose grains. */
  readonly detail: number;
  readonly blades: number;
  readonly shadowMapSize: number;
  readonly maxPixelRatio: number;
}

export const SAMPLE_QUALITY: Readonly<Record<QualityTier, SampleQuality>> = {
  low: {
    detail: 0.6,
    blades: 420,
    shadowMapSize: 1_024,
    maxPixelRatio: 1,
    occlusion: 0,
    depthOfField: false,
    bloom: false,
    samples: 0,
  },
  medium: {
    detail: 0.85,
    blades: 1_000,
    shadowMapSize: 2_048,
    maxPixelRatio: 1,
    occlusion: 0.5,
    depthOfField: true,
    bloom: true,
    samples: 4,
  },
  high: {
    detail: 1,
    blades: 1_600,
    shadowMapSize: 4_096,
    maxPixelRatio: 1.5,
    occlusion: 1,
    depthOfField: true,
    bloom: true,
    samples: 4,
  },
};
