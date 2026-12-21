import type { GardenGround } from '@domain/world/GardenGround';
import { GardenPropsView } from '@view3d/garden/GardenPropsView';
import type { GrassLevel } from '@view3d/garden/grassLod';
import type { SeasonLook } from '@view3d/gfx/SeasonLook';
import { FarForestView } from './far/FarForestView';
import { buildForestMesh } from './forestMesh';

/** The forest's views round the clearing: the 2 m forest's, and the 20 m one's beyond it. */
export interface ForestViews {
  readonly near: GardenPropsView | null;
  /** The 20 m forest (M7-02c3); null without it. */
  readonly far: FarForestView | null;
}

/** Builds the forest's views for `ground` (M7-02, M7-02c). */
export function forestViews(
  ground: GardenGround,
  grass: GrassLevel,
  look: SeasonLook,
): ForestViews {
  const near = buildForestMesh(ground);
  return {
    near: near && new GardenPropsView(near),
    far: ground.outer && new FarForestView(ground.outer, grass, look),
  };
}
