import { PerspectiveCamera, Vector3 } from '@view3d/gfx/three';
import { ANT_EYE, AntEyeRig } from '@view3d/scene/AntEyeRig';
import { describe, expect, it } from 'vitest';

const _HEIGHT_PX = 1_000;
/** An ant's frame: her place, her up, and what her heading turns from. */
const frame = (...floats: number[]) => Float32Array.from(floats);

describe('AntEyeRig', () => {
  it('goes with her between two steps, and is there at once when she is put elsewhere', () => {
    const rig = new AntEyeRig(() => 0);
    const camera = new PerspectiveCamera();
    const a = frame(100, 0, 0, 0, 1, 0, 0, 0, -1);
    const b = frame(102, 0, 0, 0, 1, 0, 0, 0, -1);
    rig.follow(a, b, 0.5, 1 / 60, true);
    rig.apply(camera);
    expect(camera.position.x).toBeCloseTo(101);
    expect(camera.position.y).toBeCloseTo(ANT_EYE.upMm);
    expect(camera.position.z).toBeCloseTo(-ANT_EYE.aheadMm);
  });

  it('looks up a stalk when she climbs it, and keeps nearly level on a slope', () => {
    const rig = new AntEyeRig(() => 0);
    const camera = new PerspectiveCamera();
    const ahead = () => camera.getWorldDirection(new Vector3());
    // On a stalk's side facing +z: up is +z, ahead is straight up.
    const stalk = frame(50, 40, 0, 0, 0, 1, 0, 1, 0);
    rig.look(0, 0);
    for (let k = 0; k < 90; k++) rig.follow(stalk, stalk, 1, 1 / 60, true);
    rig.apply(camera);
    expect(ahead().y).toBeCloseTo(1, 1);
    const slope = frame(0, 0, 0, 0, Math.cos(0.3), Math.sin(0.3), 0, Math.sin(0.3), -Math.cos(0.3));
    for (let k = 0; k < 90; k++) rig.follow(slope, slope, 1, 1 / 60, true);
    rig.apply(camera);
    expect(ahead().y).toBeGreaterThan(0.05);
    expect(ahead().y).toBeLessThan(0.15);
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
    expect(rig.body.at.x).toBeCloseTo(3);
    expect(rig.body.at.y).toBeCloseTo(0.6);
    const up = new Vector3(0, 1, 0).applyQuaternion(rig.body.turn);
    const ahead = new Vector3(0, 0, 1).applyQuaternion(rig.body.turn);
    const steep = Math.atan(0.2);
    expect(up.x).toBeCloseTo(-Math.sin(steep));
    expect(ahead.x).toBeCloseTo(Math.cos(steep));
    expect(ahead.y).toBeCloseTo(Math.sin(steep));
  });

  it('tells which way home lies however she looks round, also just after a step', () => {
    const rig = new AntEyeRig(() => 0);
    const camera = new PerspectiveCamera();
    const here = frame(0, 0, 0, 0, 1, 0, 0, 0, -1);
    // Home is 100 mm to the +x side; yaw 0 looks along −z, a positive yaw turns left.
    for (const yaw of [0, 0.6, -0.6, 1.5, -2.4, 3]) {
      rig.look(yaw, 0);
      rig.follow(here, here, 1, 1 / 60, true);
      rig.apply(camera);
      rig.follow(here, here, 1, 1 / 60, true);
      const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const ahead = camera.getWorldDirection(new Vector3());
      expect(rig.bearingOf(100, 0, 0)).toBeCloseTo(Math.atan2(right.x, ahead.x));
    }
  });

  it('stays before the wall behind her in the nest', () => {
    // Soil from 3 mm behind her back.
    const rig = new AntEyeRig(
      () => 0,
      (_x, _y, z) => z > 3,
    );
    const camera = new PerspectiveCamera();
    const tunnel = frame(0, 0, 0, 0, 1, 0, 0, 0, -1);
    rig.zoom(-10);
    for (let k = 0; k < 120; k++) {
      rig.advance(1 / 60);
      rig.follow(tunnel, tunnel, 1, 1 / 60, false);
      rig.apply(camera);
      expect(camera.position.z).toBeLessThan(3);
    }
    expect(rig.behindMm).toBeGreaterThan(1);
  });
});
