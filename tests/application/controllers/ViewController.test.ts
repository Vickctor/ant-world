import { ViewController } from '@application/controllers/ViewController';
import type { SceneView, SceneViews } from '@application/ports/SceneViews';
import { ViewPresenter } from '@application/presenters/ViewPresenter';
import { describe, expect, it } from 'vitest';

class FakeViews implements SceneViews {
  active: SceneView = 'garden';
  switching = false;
  closeness = 0;
  show(view: SceneView): void {
    this.active = view;
    this.switching = true;
  }
}

describe('ViewController and ViewPresenter', () => {
  it('do nothing and show nothing until the 3D view attaches', () => {
    const controller = new ViewController();
    const presenter = new ViewPresenter(controller);
    controller.toggle();
    controller.show('slice');
    expect(presenter.getSnapshot()).toEqual({ active: null, switching: false });
  });

  it('switch the attached view and report it on refresh', () => {
    const controller = new ViewController();
    const presenter = new ViewPresenter(controller);
    const views = new FakeViews();
    controller.attach(views);
    controller.toggle();
    expect(views.active).toBe('slice');
    presenter.refresh();
    expect(presenter.getSnapshot()).toEqual({ active: 'slice', switching: true });
    views.switching = false;
    controller.toggle();
    expect(views.active).toBe('garden');
    controller.show('garden');
    controller.attach(null);
    presenter.refresh();
    expect(presenter.getSnapshot().active).toBeNull();
  });
});
