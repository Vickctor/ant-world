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
    expect(camera.position.x).toBeCloseTo(ANT_EYE.walkMmPerS + ANT_EYE.aheadMm);
    expect(camera.position.z).toBeCloseTo(0);
    expect(camera.position.y).toBeCloseTo(ANT_EYE.walkMmPerS * 0.1 + ANT_EYE.upMm);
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

  it('is drawn behind the ant by the wheel, looking down on her, and back into her eye', () => {
    const rig = new AntEyeRig(() => 0);
    const camera = new PerspectiveCamera();
    rig.place({ x: 0, z: 0, yaw: 0, pitch: 0 });
    const settle = () => {
      for (let k = 0; k < 120; k++) rig.advance(1 / 60);
      rig.apply(camera);
    };
    rig.zoom(-1);
    settle();
    expect(camera.position.z).toBeGreaterThan(4);
    expect(camera.position.y).toBeGreaterThan(3);
    expect(camera.rotation.x).toBeLessThan(-0.5);
    rig.zoom(-1_000);
    settle();
    expect(rig.behindMm).toBeCloseTo(ANT_EYE.behindMm.to);
    rig.zoom(1_000);
    settle();
    expect(rig.behindMm).toBe(0);
    expect(camera.position.z).toBeCloseTo(-ANT_EYE.aheadMm);
    expect(camera.rotation.x).toBeCloseTo(0);
  });

  it('lays the body on the slope under it', () => {
    const rig = new AntEyeRig((x) => x * 0.2);
    rig.place({ x: 3, z: 0, yaw: -Math.PI / 2, pitch: 0.4 });
    rig.apply(new PerspectiveCamera());
    expect(rig.body.x).toBeCloseTo(3);
    expect(rig.body.y).toBeCloseTo(0.6);
    expect(rig.body.pitch).toBeCloseTo(Math.atan(0.2));
    expect(rig.body.roll).toBeCloseTo(0);
    rig.place({ x: 0, z: 0, yaw: 0, pitch: 0 });
    rig.apply(new PerspectiveCamera());
    // Uphill is on her right: her left side is the lower one.
    expect(rig.body.pitch).toBeCloseTo(0);
    expect(rig.body.roll).toBeCloseTo(-Math.atan(0.2));
  });
});
