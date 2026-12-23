import { CameraDirector } from '@view3d/scene/CameraDirector';
import { GardenCameraRig, lerpGardenPose } from '@view3d/scene/GardenCameraRig';
import { GardenViewPath } from '@view3d/scene/GardenViewPath';
import { SLICE_MAX_ZOOM, SliceCameraRig } from '@view3d/scene/SliceCameraRig';
import { SliceViewPath } from '@view3d/scene/SliceViewPath';
import { ViewSwitcher } from '@view3d/scene/ViewSwitcher';
import { Object3D, PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';

const LIMITS = {
  halfMm: 250,
  minDistanceMm: 40,
  maxDistanceMm: 1_100,
  minPitch: 0.2,
  maxPitch: 1.45,
};
const ENTRANCE = { x: 30, z: 35 };
const FRAME = { centreX: 0, centreY: 100, widthMm: 300, heightMm: 200, faceZ: 0 };
const flat = () => 0;
/** Seconds per frame of the tests' switches. */
const FRAME_S = 1 / 60;

function scene(
  start: { targetX: number; targetZ: number; distance: number } = {
    targetX: 0,
    targetZ: 0,
    distance: 600,
  },
) {
  const camera = new PerspectiveCamera(35, 1.5, 5, 8_000);
  const garden = new GardenCameraRig(LIMITS, flat, { ...start, yaw: 0.3, pitch: 0.7 });
  const slice = new SliceCameraRig(FRAME);
  const objects = { garden: new Object3D(), slice: new Object3D() };
  const switcher = new ViewSwitcher(
    camera,
    {
      garden: {
        object: objects.garden,
        rig: garden,
        path: new GardenViewPath(garden, ENTRANCE.x, ENTRANCE.z),
        enter: () => {},
      },
      slice: {
        object: objects.slice,
        rig: slice,
        path: new SliceViewPath(slice, 1, FRAME.heightMm / 2),
        enter: () => {},
      },
    },
    'garden',
  );
  const director = new CameraDirector(switcher, garden, slice, ENTRANCE);
  slice.apply(camera);
  return { camera, garden, slice, objects, switcher, director };
}

/** Runs frames until the switch is over; returns how many. */
function finish(switcher: ViewSwitcher): number {
  let frames = 0;
  while (switcher.switching && frames < 1_000) {
    switcher.update(FRAME_S);
    frames++;
  }
  return frames;
}

describe('lerpGardenPose', () => {
  it('turns the short way round and changes distance geometrically', () => {
    const out = { targetX: 0, targetZ: 0, yaw: 0, pitch: 0, distance: 0 };
    const a = { targetX: 0, targetZ: 0, yaw: 3, pitch: 0.2, distance: 1_000 };
    const b = { targetX: 100, targetZ: -50, yaw: -3, pitch: 1.2, distance: 10 };
    lerpGardenPose(a, b, 0.5, out);
    expect(out.yaw).toBeCloseTo(Math.PI, 6); // through ±π, not through 0
    expect(out.distance).toBeCloseTo(100, 6);
    expect([out.targetX, out.targetZ, out.pitch]).toEqual([50, -25, 0.7]);
  });
});

describe('ViewSwitcher with camera paths', () => {
  it('dives onto the entrance, swaps halfway, and pulls back out of the shaft', () => {
    const { switcher, garden, slice, objects } = scene();
    switcher.show('slice');
    expect(switcher.active).toBe('slice');
    expect(switcher.visible).toBe('garden');
    expect(switcher.switching).toBe(true);
    let swappedAt = -1;
    let closest = Number.POSITIVE_INFINITY;
    for (let frame = 0; switcher.switching; frame++) {
      switcher.update(FRAME_S);
      if (switcher.visible === 'garden') {
        closest = Math.min(closest, garden.pose.distance);
      } else if (swappedAt < 0) {
        swappedAt = frame;
        expect(slice.zoomFactor).toBeGreaterThan(SLICE_MAX_ZOOM * 0.9);
      }
    }
    expect(closest).toBeLessThan(LIMITS.minDistanceMm * 1.1);
    // The garden camera is left looking down the hole, as close as it goes.
    expect(garden.pose.distance).toBeCloseTo(LIMITS.minDistanceMm, 6);
    expect(garden.pose.pitch).toBeCloseTo(LIMITS.maxPitch, 6);
    expect(garden.pose.targetX).toBeCloseTo(ENTRANCE.x, 6);
    expect(swappedAt).toBeGreaterThan(10);
    expect(slice.zoomFactor).toBeCloseTo(1, 6);
    expect([objects.garden.visible, objects.slice.visible]).toEqual([false, true]);
  });

  it('comes back to where the player left the garden, not right on the ground', () => {
    const { switcher, garden } = scene({ targetX: -120, targetZ: 80, distance: 500 });
    switcher.show('slice');
    finish(switcher);
    switcher.show('garden');
    finish(switcher);
    expect(switcher.visible).toBe('garden');
    expect(garden.pose.targetX).toBeCloseTo(-120, 6);
    expect(garden.pose.distance).toBeCloseTo(500, 6);
  });

  it('ignores a second switch while one is running, and tells its listener twice', () => {
    const { switcher } = scene();
    let calls = 0;
    switcher.onChange(() => calls++);
    switcher.show('slice');
    switcher.show('garden');
    expect(switcher.active).toBe('slice');
    const frames = finish(switcher);
    expect(frames).toBeLessThan(90); // about a second
    expect(calls).toBe(2);
  });
});

describe('CameraDirector', () => {
  it('zooming in near the entrance draws the view onto it and then goes down the hole', () => {
    const { director, switcher, garden } = scene({ targetX: 90, targetZ: 60, distance: 250 });
    let steps = 0;
    while (switcher.active === 'garden' && steps < 100) {
      director.zoom(1);
      steps++;
    }
    expect(switcher.active).toBe('slice');
    expect(
      Math.hypot(garden.pose.targetX - ENTRANCE.x, garden.pose.targetZ - ENTRANCE.z),
    ).toBeLessThan(24);
    expect(steps).toBeLessThan(40);
  });

  it('while following an ant, zooming only zooms: no pull onto the entrance, no switch', () => {
    const { director, switcher, garden } = scene({ targetX: 40, targetZ: 40, distance: 250 });
    director.following = true;
    for (let i = 0; i < 100; i++) director.zoom(1);
    expect(switcher.active).toBe('garden');
    expect(garden.pose.distance).toBe(LIMITS.minDistanceMm);
    expect([garden.pose.targetX, garden.pose.targetZ]).toEqual([40, 40]);
  });

  it('zooming in far from the entrance stops at the closest zoom and stays in the garden', () => {
    const { director, switcher, garden } = scene({ targetX: -200, targetZ: -200, distance: 250 });
    for (let i = 0; i < 100; i++) director.zoom(1);
    expect(switcher.active).toBe('garden');
    expect(garden.pose.distance).toBe(LIMITS.minDistanceMm);
    expect(garden.pose.targetX).toBe(-200);
  });

  it('zooming out past the whole slice brings the camera back up, and gestures wait meanwhile', () => {
    const { director, switcher, slice } = scene();
    switcher.show('slice');
    director.zoom(-5); // ignored: switching
    finish(switcher);
    director.zoom(3);
    expect(slice.zoomFactor).toBeGreaterThan(1);
    director.zoom(-10); // back to the whole slice
    director.zoom(-1); // one step past it is not enough…
    expect(switcher.active).toBe('slice');
    director.zoom(-1); // …two are
    expect(switcher.active).toBe('garden');
  });
});

describe('ViewSwitcher.tour (ADR-0120)', () => {
  it('shows each view once before the start, and ends where it began', async () => {
    const { switcher, objects } = scene();
    const seen: string[] = [];
    await switcher.tour(async () => {
      expect(objects[switcher.visible].visible).toBe(true);
      seen.push(switcher.visible);
    });
    expect(seen).toEqual(['garden', 'slice']);
    expect([switcher.visible, switcher.active]).toEqual(['garden', 'garden']);
    expect([objects.garden.visible, objects.slice.visible]).toEqual([true, false]);
  });

  it('comes back even when a view cannot be shown', async () => {
    const { switcher } = scene();
    const look = async () => {
      if (switcher.visible === 'slice') throw new Error('lost');
    };
    await expect(switcher.tour(look)).rejects.toThrow('lost');
    expect(switcher.visible).toBe('garden');
  });
});
