import type { GardenGround } from '@domain/world/GardenGround';
import { GardenPropsView } from '@view3d/garden/GardenPropsView';
import type { TerrainMesh } from '@view3d/garden/TerrainView';
import { buildBigForest, DETAIL_UNSEEN, type DetailLevels } from './farForestMesh';
import { buildForestMesh } from './forestMesh';

/** The forest's views round the clearing: the 2 m forest's, and the 20 m one's beyond it. */
export interface ForestViews {
  /** The 20 m forest's floor, in place of the plain skirt; null without it. */
  readonly floor: TerrainMesh | null;
  readonly props: readonly GardenPropsView[];
  /** How far the big forest reaches from the middle (mm); 0 without it. */
  readonly outerHalfMm: number;
}

/**
 * Until the colony walks out (M7-02c, ADR-0095), the whole 20 m forest beyond the 2 m one is
 * unseen: dark ground, the big trees and the logs.
 */
const ALL_UNSEEN: DetailLevels = { regionMm: 500, at: () => DETAIL_UNSEEN };

/** Builds the forest's meshes for `ground` (M7-02, M7-02c). */
export function forestViews(ground: GardenGround): ForestViews {
  const props: GardenPropsView[] = [];
  const near = buildForestMesh(ground);
  if (near) props.push(new GardenPropsView(near));
  const outer = ground.outer;
  if (!outer) return { floor: null, props, outerHalfMm: 0 };
  const far = buildBigForest(outer, ALL_UNSEEN);
  props.push(new GardenPropsView(far.unseen));
  return { floor: far.ground, props, outerHalfMm: outer.halfMm };
}
