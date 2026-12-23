import { PerspectiveCamera } from '@view3d/gfx/three';
import { ANT_EYE, AntEyeRig } from '@view3d/scene/AntEyeRig';
import { describe, expect, it } from 'vitest';

const HEIGHT_PX = 1_000;
/** What the keys slide a rig by in one second (`CameraKeys`). */
const SECOND_PX = 0.8 * HEIGHT_PX;

describe('AntEyeRig', () => {
  it('walks at an ant’s pace the way it looks, and keeps to the ground', () => {
    const rig = new AntEyeRig((x) => x * 0.1);
    const camera = new PerspectiveCamera();
    rig.place({ x: 0, z: 0, yaw: -Math.PI / 2, pitch: 0.4 });
    rig.pan(0, SECOND_PX, HEIGHT_PX);
    rig.apply(camera);
    expect(camera.position.x).toBeCloseTo(ANT_EYE.walkMmPerS);
    expect(camera.position.z).toBeCloseTo(0);
    expect(camera.position.y).toBeCloseTo(ANT_EYE.walkMmPerS * 0.1 + rig.heightMm);
  });

  it('steps to its right, and runs faster', () => {
    const rig = new AntEyeRig(() => 0);
    const camera = new PerspectiveCamera();
    rig.place({ x: 0, z: 0, yaw: 0, pitch: 0 });
    rig.running = true;
    rig.pan(-SECOND_PX, 0, HEIGHT_PX);
    rig.apply(camera);
    expect(camera.position.x).toBeCloseTo(ANT_EYE.walkMmPerS * ANT_EYE.runTimes);
  });

  it('flies the way it looks in the nest', () => {
    const rig = new AntEyeRig(() => 0);
    const camera = new PerspectiveCamera();
    rig.place({ x: 0, y: 50, z: 0, yaw: 0, pitch: Math.PI / 6 });
    rig.pan(0, SECOND_PX, HEIGHT_PX);
    rig.apply(camera);
    expect(camera.position.y).toBeCloseTo(50 + ANT_EYE.walkMmPerS / 2);
  });
});
