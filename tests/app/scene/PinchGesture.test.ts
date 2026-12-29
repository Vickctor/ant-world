import { PinchGesture } from '@app/scene/PinchGesture';
import { type CameraRig, ZOOM_PER_STEP } from '@view3d/scene/CameraRig';
import { describe, expect, it } from 'vitest';

/** A rig that adds up what it is told. */
function spyRig() {
  const told = { yaw: 0, pitch: 0, panX: 0, panY: 0, closer: 1 };
  const rig: CameraRig = {
    orbit(yaw, pitch) {
      told.yaw += yaw;
      told.pitch += pitch;
    },
    pan(dx, dy) {
      told.panX += dx;
      told.panY += dy;
    },
    zoom(steps) {
      told.closer *= ZOOM_PER_STEP ** steps;
    },
    closeness: () => 0,
    apply: () => {},
  };
  return { told, rig };
}

type Point = readonly [number, number];

/** Two fingers from `from` to `to` in small moves. */
function drag(from: readonly [Point, Point], to: readonly [Point, Point], mapOnly = false) {
  const { told, rig } = spyRig();
  const gesture = new PinchGesture();
  const at = (k: 0 | 1, t: number) => ({
    x: from[k][0] + (to[k][0] - from[k][0]) * t,
    y: from[k][1] + (to[k][1] - from[k][1]) * t,
  });
  gesture.begin(at(0, 0), at(1, 0), mapOnly);
  for (let n = 1; n <= 100; n++) gesture.move(at(0, n / 100), at(1, n / 100), rig, 600);
  return told;
}

describe('two fingers on the scene (M8-16)', () => {
  it('zoom by as much as they are spread, and neither tilt nor slide', () => {
    const told = drag(
      [
        [300, 300],
        [500, 300],
      ],
      [
        [200, 300],
        [600, 300],
      ],
    );
    // A little is lost to find out what the fingers mean.
    expect(told.closer).toBeGreaterThan(1.8);
    expect(told.closer).toBeLessThanOrEqual(2.001);
    expect(told).toMatchObject({ pitch: 0, panX: 0, panY: 0 });
    expect(told.yaw).toBeCloseTo(0);
  });

  it('tilt and turn the camera side by side, without zooming', () => {
    const told = drag(
      [
        [300, 300],
        [400, 300],
      ],
      [
        [300, 400],
        [400, 400],
      ],
    );
    expect(told.pitch).toBeGreaterThan(0.4);
    expect(told).toMatchObject({ closer: 1, panX: 0, panY: 0 });
  });

  it('turn the view with them', () => {
    const { rig, told } = spyRig();
    const gesture = new PinchGesture();
    const at = (angle: number) =>
      [
        { x: 400 - Math.cos(angle) * 100, y: 300 - Math.sin(angle) * 100 },
        { x: 400 + Math.cos(angle) * 100, y: 300 + Math.sin(angle) * 100 },
      ] as const;
    gesture.begin(...at(0), false);
    for (let n = 1; n <= 100; n++) gesture.move(...at(n / 100), rig, 600);
    expect(told.yaw).toBeGreaterThan(0.8);
    expect(told.yaw).toBeLessThanOrEqual(1.001);
    expect(told.closer).toBeCloseTo(1);
  });

  it('slide the view side by side while one finger would draw', () => {
    const told = drag(
      [
        [300, 300],
        [400, 300],
      ],
      [
        [350, 380],
        [450, 380],
      ],
      true,
    );
    expect(told.panX).toBeCloseTo(50);
    expect(told.panY).toBeCloseTo(80);
    expect(told.pitch).toBe(0);
  });
});
