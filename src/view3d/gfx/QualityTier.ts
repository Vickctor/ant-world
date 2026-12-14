import type { QualityTier } from '@application/ports/SettingsStore';
import type { GrassLevel } from '../garden/grassLod';

/** What a quality tier draws (docs/ASSETS.md "Minőségi fokozatok"). */
export interface RenderQuality {
  /** Shadow map size; 0: no shadow. */
  readonly shadowMapSize: number;
  /** The shadow is redrawn every n-th frame. */
  readonly shadowEveryNthFrame: number;
  readonly grass: GrassLevel;
  /** The device pixel ratio is capped here. */
  readonly maxPixelRatio: number;
  readonly antialias: boolean;
}

/**
 * The tiers (M1-12): the medium one is what the game drew before there were tiers; the low one
 * drops the shadow, thins the grass and draws at one pixel per CSS pixel without smoothing;
 * the high one redraws a finer shadow every frame among denser grass.
 */
export const RENDER_QUALITY: Readonly<Record<QualityTier, RenderQuality>> = {
  low: {
    shadowMapSize: 0,
    shadowEveryNthFrame: 1,
    grass: 'low',
    maxPixelRatio: 1,
    antialias: false,
  },
  medium: {
    shadowMapSize: 1_024,
    shadowEveryNthFrame: 2,
    grass: 'medium',
    maxPixelRatio: 2,
    antialias: true,
  },
  high: {
    shadowMapSize: 2_048,
    shadowEveryNthFrame: 1,
    grass: 'high',
    maxPixelRatio: 2,
    antialias: true,
  },
};
