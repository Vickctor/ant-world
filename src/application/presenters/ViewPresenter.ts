import type { ViewController } from '../controllers/ViewController';
import type { SceneView } from '../ports/SceneViews';
import { Presenter } from './Presenter';

export interface ViewViewModel {
  /** The view shown or being switched to; null until the 3D view is up. */
  readonly active: SceneView | null;
  readonly switching: boolean;
}

/** Which view the 3D scene shows, for the HUD's view button. */
export class ViewPresenter extends Presenter<ViewViewModel> {
  readonly #controller: ViewController;

  constructor(controller: ViewController) {
    super(ViewPresenter.#build(controller));
    this.#controller = controller;
  }

  protected compute(): ViewViewModel {
    return ViewPresenter.#build(this.#controller);
  }

  static #build(controller: ViewController): ViewViewModel {
    const views = controller.views;
    return { active: views?.active ?? null, switching: views?.switching ?? false };
  }
}
