import { SCENE_VIEW_NAMES, type SceneView, type SceneViews } from '@application/ports/SceneViews';
import type { Object3D, PerspectiveCamera } from '../gfx/three';
import type { CameraRig } from './CameraRig';

export type { SceneView } from '@application/ports/SceneViews';
export const SCENE_VIEWS = SCENE_VIEW_NAMES;

/**
 * A view's half of the camera path between the two views: the camera leaves a view towards
 * the nest entrance and arrives in the other one from it.
 */
export interface ViewPath {
  /** Called once before a leg, with the rig's current pose. */
  begin(leg: 'leave' | 'arrive'): void;
  /** Puts the rig `t` (0..1, already eased) of the way along the leg. */
  at(t: number): void;
}

/** One of the switchable views: its objects, its camera and what changes on entering it. */
export interface SwitchableView {
  readonly object: Object3D;
  readonly rig: CameraRig;
  /** Runs when the view becomes visible: lighting, background. */
  readonly enter: () => void;
  /** The camera path; without one the switch is instant. */
  readonly path?: ViewPath;
}

/** Seconds for each leg of the camera path (leave, then arrive). */
const LEG_SECONDS = 0.55;

/**
 * Switches between the garden and the nest slice (ADR-0011): only the visible view's objects
 * are drawn, and its rig drives the camera. With paths, a switch is a camera move: the camera
 * dives towards the entrance in the old view, the views swap there, and it pulls back out in
 * the new one (`update` drives it). Gestures wait until it has arrived (`switching`).
 */
export class ViewSwitcher implements SceneViews {
  readonly #camera: PerspectiveCamera;
  readonly #views: Readonly<Record<SceneView, SwitchableView>>;
  #visible: SceneView;
  #target: SceneView;
  /** Seconds into the switch; negative when not switching. */
  #elapsed = -1;
  #listener: (() => void) | null = null;

  constructor(
    camera: PerspectiveCamera,
    views: Readonly<Record<SceneView, SwitchableView>>,
    initial: SceneView,
  ) {
    this.#camera = camera;
    this.#views = views;
    this.#visible = initial;
    this.#target = initial;
    for (const view of SCENE_VIEWS) {
      views[view].object.visible = view === initial;
    }
    views[initial].enter();
  }

  /** The view being shown, or being switched to. */
  get active(): SceneView {
    return this.#target;
  }

  /** The view whose objects are drawn now; during a switch it changes halfway. */
  get visible(): SceneView {
    return this.#visible;
  }

  /** How near the visible view's camera is: 0 far, 1 at its closest (M5-01). */
  get closeness(): number {
    return this.#views[this.#visible].rig.closeness();
  }

  get switching(): boolean {
    return this.#elapsed >= 0;
  }

  /** The rig that takes the player's gestures now. */
  get rig(): CameraRig {
    return this.#views[this.#visible].rig;
  }

  /** Called when `active` changes (the HUD's view button). */
  onChange(listener: (() => void) | null): void {
    this.#listener = listener;
  }

  show(view: SceneView): void {
    if (view === this.#target || this.switching) {
      return;
    }
    this.#target = view;
    const from = this.#views[this.#visible];
    const to = this.#views[view];
    if (from.path && to.path) {
      this.#elapsed = 0;
      from.path.begin('leave');
    } else {
      this.#swap();
    }
    this.#listener?.();
  }

  /** To `view` at once, whatever goes on: an ant walked through the entrance (M9-03). */
  cut(view: SceneView): void {
    if (view === this.#visible && !this.switching) return;
    this.#elapsed = -1;
    this.#target = view;
    this.#enter(view);
    this.#listener?.();
  }

  toggle(): void {
    this.show(this.#target === 'garden' ? 'slice' : 'garden');
  }

  /** Before the game starts: puts each view before the camera for `look`, and comes back. */
  async tour(look: () => Promise<void>): Promise<void> {
    const home = this.#visible;
    await look();
    for (const view of SCENE_VIEWS) {
      if (view === home) continue;
      this.#enter(view);
      try {
        await look();
      } finally {
        this.#enter(home);
      }
    }
  }

  /** Per frame: moves the camera along a running switch. */
  update(dtSeconds: number): void {
    if (!this.switching) {
      return;
    }
    const before = this.#elapsed;
    this.#elapsed += dtSeconds;
    if (before < LEG_SECONDS && this.#elapsed >= LEG_SECONDS) {
      this.#views[this.#visible].path?.at(1);
      this.#swap();
      this.#views[this.#visible].path?.begin('arrive');
    }
    if (this.#elapsed < LEG_SECONDS) {
      this.#views[this.#visible].path?.at(ease(this.#elapsed / LEG_SECONDS));
    } else {
      const t = Math.min(1, (this.#elapsed - LEG_SECONDS) / LEG_SECONDS);
      this.#views[this.#visible].path?.at(ease(t));
      if (t >= 1) {
        this.#elapsed = -1;
        this.#listener?.();
      }
    }
  }

  /** Per frame, or after a resize: places the camera for the visible view. */
  apply(): void {
    this.#views[this.#visible].rig.apply(this.#camera);
  }

  #swap(): void {
    this.#enter(this.#target);
  }

  #enter(view: SceneView): void {
    this.#views[this.#visible].object.visible = false;
    this.#visible = view;
    const next = this.#views[this.#visible];
    next.object.visible = true;
    next.enter();
    next.rig.apply(this.#camera);
  }
}

function ease(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}
