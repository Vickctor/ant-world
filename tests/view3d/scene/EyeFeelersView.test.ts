import { type Object3D, PerspectiveCamera, Vector3 } from '@view3d/gfx/three';
import { EyeFeelersView } from '@view3d/scene/EyeFeelersView';
import { EyeGesture } from '@view3d/scene/EyeGesture';
import { describe, expect, it } from 'vitest';

const GESTURE = new EyeGesture({ bite: { lastsS: 0.36, meetsS: 0.17 }, tapS: 0.26 });
const STILL = { yaw: 0, pitch: 0 };

/** Where `part` grows from, on the screen (−1 … 1). */
function rootOnScreen(part: Object3D, camera: PerspectiveCamera): Vector3 {
  return part.getWorldPosition(new Vector3()).project(camera);
}

describe('EyeFeelersView', () => {
  it.each([40, 70, 100])('grows from below the picture with a lens of %i°', (fov) => {
    const view = new EyeFeelersView();
    const camera = new PerspectiveCamera(fov, 16 / 9, 0.15, 1_000);
    camera.position.set(5, 2, -3);
    camera.rotation.set(0.3, 1.1, 0, 'YXZ');
    camera.updateMatrixWorld();
    for (const walking of [false, true]) {
      for (let k = 0; k < 200; k++) {
        view.update(camera, STILL, walking, false, GESTURE, 0.05);
        view.object.updateMatrixWorld(true);
        for (const part of view.object.children) {
          expect(rootOnScreen(part, camera).y).toBeLessThan(-1);
        }
      }
    }
    view.dispose();
  });

  it('leaves the middle of the picture free', () => {
    const view = new EyeFeelersView();
    const camera = new PerspectiveCamera(70, 16 / 9, 0.15, 1_000);
    camera.updateMatrixWorld();
    for (let k = 0; k < 400; k++) {
      view.update(camera, STILL, true, false, GESTURE, 0.05);
      view.object.updateMatrixWorld(true);
      // The antennae: a root, in it the scape and the elbow with the outer part.
      for (const antenna of view.object.children.slice(0, 2)) {
        const elbow = antenna.children[1] as Object3D;
        const tip = elbow.localToWorld(new Vector3(0, 0.02, -1.75)).project(camera);
        expect(Math.abs(tip.x)).toBeGreaterThan(0.2);
        expect(Math.abs(rootOnScreen(elbow, camera).x)).toBeGreaterThan(0.4);
      }
    }
    view.dispose();
  });
});
