export const SCENE_VIEW_NAMES = ['garden', 'slice'] as const;
/** The two places the player looks at (ADR-0011): the garden surface and the nest slice. */
export type SceneView = (typeof SCENE_VIEW_NAMES)[number];

/** The 3D view's switch between the garden and the nest slice, as the HUD drives it. */
export interface SceneViews {
  /** The view being shown, or being switched to. */
  readonly active: SceneView;
  /** True while the camera moves from one view to the other. */
  readonly switching: boolean;
  show(view: SceneView): void;
}
