import type { SceneView, SceneViews } from '../ports/SceneViews';

/**
 * The HUD's way to switch between the garden and the nest slice. The 3D view attaches its
 * switch once the renderer is up; until then (and without a 3D view) the buttons do nothing.
 */
export class ViewController {
  #views: SceneViews | null = null;

  get views(): SceneViews | null {
    return this.#views;
  }

  attach(views: SceneViews | null): void {
    this.#views = views;
  }

  show(view: SceneView): void {
    this.#views?.show(view);
  }

  toggle(): void {
    const views = this.#views;
    if (views) {
      views.show(views.active === 'garden' ? 'slice' : 'garden');
    }
  }
}
