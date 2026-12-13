import { clampGardenPose, GardenCameraRig, gardenCameraEye } from '@view3d/scene/GardenCameraRig';
import { SliceCameraRig } from '@view3d/scene/SliceCameraRig';
import { ViewSwitcher } from '@view3d/scene/ViewSwitcher';
import { Object3D, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';

const LIMITS = {
  halfMm: 250,
  minDistanceMm: 40,
  maxDistanceMm: 1_000,
  minPitch: 0.2,
  maxPitch: 1.4,
};
const POSE = { targetX: 0, targetZ: 0, yaw: 0, pitch: 0.7, distance: 500 };
const flat = () => 0;

function forwardOf(camera: PerspectiveCamera): Vector3 {
  return camera.getWorldDirection(new Vector3());
}

describe('GardenCameraRig', () => {
  it('stands the camera at distance and pitch from the target; yaw 0 looks along −z', () => {
    const eye = new Float64Array(3);
    gardenCameraEye(POSE, 5, eye);
    expect(Math.hypot(eye[0] ?? 0, (eye[1] ?? 0) - 5, eye[2] ?? 0)).toBeCloseTo(500, 6);
    expect(eye[0]).toBeCloseTo(0, 6);
    expect(eye[2]).toBeGreaterThan(0);
    expect(Math.asin(((eye[1] ?? 0) - 5) / 500)).toBeCloseTo(0.7, 6);
  });

  it('clamps the pose to its limits and wraps the yaw', () => {
    const p = { ...POSE };
    clampGardenPose({ targetX: 900, targetZ: -900, yaw: 7, pitch: 3, distance: 5 }, LIMITS, p);
    expect(p.targetX).toBe(250);
    expect(p.targetZ).toBe(-250);
    expect(p.pitch).toBe(1.4);
    expect(p.distance).toBe(40);
    expect(p.yaw).toBeCloseTo(7 - 2 * Math.PI, 9);
  });

  it('zooms in on positive steps and keeps within limits', () => {
    const rig = new GardenCameraRig(LIMITS, flat, POSE);
    rig.zoom(1);
    expect(rig.pose.distance).toBeLessThan(500);
    rig.zoom(-100);
    expect(rig.pose.distance).toBe(1_000);
  });

  it('pans with the drag: the ground follows the pointer', () => {
    const rig = new GardenCameraRig(LIMITS, flat, POSE);
    rig.pan(100, 0, 800);
    // Dragging right moves the view left: the target goes to −x when looking along −z.
    expect(rig.pose.targetX).toBeLessThan(0);
    expect(rig.pose.targetZ).toBeCloseTo(0, 9);
    rig.pan(0, 100, 800);
    // Dragging down pulls the ground closer: the target moves away from the camera.
    expect(rig.pose.targetZ).toBeLessThan(0);
  });

  it('moves the distance towards a goal evenly in scale (following an ant)', () => {
    const rig = new GardenCameraRig(LIMITS, flat, { ...POSE, distance: 640 });
    rig.distanceToward(160, 0.5);
    expect(rig.pose.distance).toBeCloseTo(320, 6);
    rig.distanceToward(1, 1);
    expect(rig.pose.distance).toBe(LIMITS.minDistanceMm);
  });

  it('looks at the target and stays above the ground', () => {
    const camera = new PerspectiveCamera(35, 1.5, 5, 8_000);
    const rig = new GardenCameraRig(LIMITS, () => 30, { ...POSE, pitch: 0.2, distance: 40 });
    rig.apply(camera);
    expect(camera.position.y).toBeGreaterThanOrEqual(38);
    const toTarget = new Vector3(0, 30, 0).sub(camera.position).normalize();
    expect(forwardOf(camera).dot(toTarget)).toBeCloseTo(1, 6);
  });
});

describe('SliceCameraRig', () => {
  const frame = { centreX: 0, centreY: 100, widthMm: 300, heightMm: 200, faceZ: -4 };

  it('fits the whole slice square on at any aspect ratio', () => {
    for (const aspect of [0.6, 1, 2.5]) {
      const camera = new PerspectiveCamera(30, aspect, 5, 8_000);
      new SliceCameraRig(frame).apply(camera);
      expect(camera.position.x).toBeCloseTo(0, 6);
      expect(camera.position.y).toBeCloseTo(100, 6);
      const distance = camera.position.z - frame.faceZ;
      const visibleHeight = 2 * distance * Math.tan((camera.fov * Math.PI) / 360);
      expect(visibleHeight).toBeGreaterThanOrEqual(frame.heightMm);
      expect(visibleHeight * aspect).toBeGreaterThanOrEqual(frame.widthMm);
      expect(forwardOf(camera).z).toBeCloseTo(-1, 6);
    }
  });

  it('tilts at most 30° from square on, still looking at the slice', () => {
    const camera = new PerspectiveCamera(30, 1.5, 5, 8_000);
    const rig = new SliceCameraRig(frame);
    rig.orbit(2, -2);
    rig.apply(camera);
    const forward = forwardOf(camera);
    expect(Math.acos(-forward.z)).toBeGreaterThan(Math.PI / 6);
    expect(Math.atan2(-forward.x, -forward.z)).toBeCloseTo(Math.PI / 6, 6);
    expect(Math.asin(-forward.y)).toBeCloseTo(-Math.PI / 6, 6);
    const toCentre = new Vector3(0, 100, frame.faceZ).sub(camera.position).normalize();
    expect(forward.dot(toCentre)).toBeCloseTo(1, 6);
  });

  it('moves its centre and zoom towards a point on the face (following an ant)', () => {
    const camera = new PerspectiveCamera(30, 1.5, 5, 8_000);
    const rig = new SliceCameraRig(frame);
    rig.focusToward(80, 60, 1);
    rig.apply(camera);
    expect(camera.position.x).toBeCloseTo(0, 6); // the whole slice is in view: nothing to pan
    rig.zoomToward(4, 0.5);
    expect(rig.zoomFactor).toBeCloseTo(2, 6);
    rig.zoomToward(4, 1);
    rig.focusToward(80, 60, 1);
    rig.apply(camera);
    expect(camera.position.x).toBeCloseTo(80, 6);
    expect(camera.position.y).toBeCloseTo(60, 6);
  });

  it('pans only when zoomed in, and only within the slice', () => {
    const camera = new PerspectiveCamera(30, 1.5, 5, 8_000);
    const rig = new SliceCameraRig(frame);
    rig.apply(camera);
    rig.pan(-500, 0, 600);
    rig.apply(camera);
    expect(camera.position.x).toBeCloseTo(0, 6);
    rig.zoom(10);
    rig.pan(-5_000, 0, 600);
    rig.apply(camera);
    expect(camera.position.x).toBeGreaterThan(0);
    expect(camera.position.x).toBeLessThan(frame.widthMm * 0.6);
  });
});

describe('ViewSwitcher', () => {
  it('draws only the active view and hands its rig the camera', () => {
    const camera = new PerspectiveCamera(30, 1.5, 5, 8_000);
    const garden = new Object3D();
    const slice = new Object3D();
    const entered: string[] = [];
    const switcher = new ViewSwitcher(
      camera,
      {
        garden: {
          object: garden,
          rig: new GardenCameraRig(LIMITS, flat, POSE),
          enter: () => entered.push('garden'),
        },
        slice: {
          object: slice,
          rig: new SliceCameraRig({
            centreX: 0,
            centreY: 100,
            widthMm: 300,
            heightMm: 200,
            faceZ: 0,
          }),
          enter: () => entered.push('slice'),
        },
      },
      'garden',
    );
    expect([garden.visible, slice.visible]).toEqual([true, false]);
    switcher.toggle();
    expect(switcher.active).toBe('slice');
    expect([garden.visible, slice.visible]).toEqual([false, true]);
    expect(forwardOf(camera).z).toBeCloseTo(-1, 6);
    switcher.show('slice');
    switcher.show('garden');
    expect(entered).toEqual(['garden', 'slice', 'garden']);
  });
});
