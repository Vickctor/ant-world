import type { QualityTier } from '@application/ports/SettingsStore';
import type { GrassLevel } from '../garden/grassLod';
import type { GroundDetail } from './materials/GroundMaterial';
import type { CinematicOptions } from './realistic/CinematicPipeline';

/** What a quality tier draws (docs/ASSETS.md "Minőségi fokozatok"). */
export interface RenderQuality extends CinematicOptions {
  /** Shadow map size; 0: no shadow. */
  readonly shadowMapSize: number;
  /** The shadow is redrawn every n-th frame. */
  readonly shadowEveryNthFrame: number;
  readonly grass: GrassLevel;
  /** How closely the scanned soil is drawn (MR-02). */
  readonly soil: Exclude<GroundDetail, 'far' | 'beyond'>;
  /** Loose crumbs of soil lying about the entrance, seen from close by. */
  readonly crumbs: number;
  /** Most ants drawn hair by hair at once, close up (MR-03). */
  readonly hairyAnts: number;
  /** The device pixel ratio is capped here. */
  readonly maxPixelRatio: number;
}

/** The effects over the scene can change while the game runs; the rest is built in. */
export function plainerEffects(tier: QualityTier): CinematicOptions {
  return RENDER_QUALITY[tier === 'high' ? 'medium' : 'low'];
}

/** Whether these options draw the film look at all. */
export function filmed({ occlusion, depthOfField, bloom }: CinematicOptions): boolean {
  return occlusion > 0 || depthOfField || bloom;
}

/**
 * The tiers (M1-12, MR-01): the low one, for integrated graphics, has no shadow, no post
 * effects, thin grass and one pixel per CSS pixel without smoothing; the medium one, for an
 * average gaming PC, has the whole film look; the high one draws it finer, and redraws its
 * shadow every frame.
 */
export const RENDER_QUALITY: Readonly<Record<QualityTier, RenderQuality>> = {
  low: {
    shadowMapSize: 0,
    shadowEveryNthFrame: 1,
    grass: 'low',
    soil: 'plain',
    crumbs: 0,
    hairyAnts: 0,
    maxPixelRatio: 1,
    occlusion: 0,
    depthOfField: false,
    bloom: false,
    samples: 0,
  },
  medium: {
    shadowMapSize: 2_048,
    shadowEveryNthFrame: 2,
    grass: 'medium',
    soil: 'near',
    crumbs: 3_000,
    hairyAnts: 6,
    maxPixelRatio: 1.5,
    occlusion: 0.5,
    depthOfField: true,
    bloom: true,
    samples: 4,
  },
  high: {
    shadowMapSize: 4_096,
    shadowEveryNthFrame: 1,
    grass: 'high',
    soil: 'near',
    crumbs: 5_000,
    hairyAnts: 10,
    maxPixelRatio: 2,
    occlusion: 1,
    depthOfField: true,
    bloom: true,
    samples: 4,
  },
};
