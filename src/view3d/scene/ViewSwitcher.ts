import type { Object3D, PerspectiveCamera } from '../gfx/three';
import type { CameraRig } from './CameraRig';

export const SCENE_VIEWS = ['garden', 'slice'] as const;
/** The two places the player looks at (ADR-0011): the garden surface and the nest slice. */
export type SceneView = (typeof SCENE_VIEWS)[number];

/** One of the switchable views: its objects, its camera and what changes on entering it. */
export interface SwitchableView {
  readonly object: Object3D;
  readonly rig: CameraRig;
  /** Runs when the view becomes active: lighting, background. */
  readonly enter: () => void;
}

/**
 * Switches between the garden and the nest slice (ADR-0011): only the active view's objects
 * are drawn, and its rig drives the camera. The switch is instant for now; a transition can
 * come with the real scene (M1-01).
 */
export class ViewSwitcher {
  readonly #camera: PerspectiveCamera;
  readonly #views: Readonly<Record<SceneView, SwitchableView>>;
  #active: SceneView;

  constructor(
    camera: PerspectiveCamera,
    views: Readonly<Record<SceneView, SwitchableView>>,
    initial: SceneView,
  ) {
    this.#camera = camera;
    this.#views = views;
    this.#active = initial;
    for (const view of SCENE_VIEWS) {
      views[view].object.visible = view === initial;
    }
    views[initial].enter();
  }

  get active(): SceneView {
    return this.#active;
  }

  /** The rig that takes the player's gestures now. */
  get rig(): CameraRig {
    return this.#views[this.#active].rig;
  }

  show(view: SceneView): void {
    if (view === this.#active) {
      return;
    }
    this.#views[this.#active].object.visible = false;
    this.#active = view;
    const next = this.#views[view];
    next.object.visible = true;
    next.enter();
    next.rig.apply(this.#camera);
  }

  toggle(): void {
    this.show(this.#active === 'garden' ? 'slice' : 'garden');
  }

  /** Per frame, or after a resize: places the camera for the active view. */
  apply(): void {
    this.#views[this.#active].rig.apply(this.#camera);
  }
}
