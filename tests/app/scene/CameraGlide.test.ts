import { SelectionController } from '@application/controllers/SelectionController';
import { GardenCameraRig } from '@view3d/scene/GardenCameraRig';
import type { ViewSwitcher } from '@view3d/scene/ViewSwitcher';
import { describe, expect, it } from 'vitest';
import { CameraGlide } from '../../../src/app/scene/CameraGlide';
import { fakePort } from '../../support/fakePort';

const LIMITS = {
  halfMm: 10_000,
  minDistanceMm: 40,
  maxDistanceMm: 20_000,
  minPitch: 0.2,
  maxPitch: 1.45,
};

function setup(active: 'garden' | 'slice') {
  const rig = new GardenCameraRig(LIMITS, () => 0, {
    ...{ targetX: 0, targetZ: 0, yaw: 0, pitch: 0.7, distance: 600 },
  });
  const shown: string[] = [];
  const switcher = {
    active,
    switching: false,
    show: (view: string) => shown.push(view),
  } as unknown as ViewSwitcher;
  const selection = new SelectionController(fakePort({}));
  return { rig, shown, glide: new CameraGlide(rig, switcher, selection) };
}

describe('CameraGlide', () => {
  it('glides the garden camera to the point in about half a second', () => {
    const { rig, glide } = setup('garden');
    glide.lookAt(6_000, -4_000);
    glide.update(0.1);
    expect(rig.pose.targetX).toBeGreaterThan(1_000);
    expect(rig.pose.targetX).toBeLessThan(6_000);
    for (let k = 0; k < 20; k++) glide.update(0.05);
    expect(Math.abs(glide.focusX - 6_000)).toBeLessThan(1);
    expect(Math.abs(glide.focusZ + 4_000)).toBeLessThan(1);
  });

  it('lets the player take the camera over on the way', () => {
    const { rig, glide } = setup('garden');
    glide.lookAt(6_000, 0);
    glide.update(0.05);
    rig.pan(50, 0, 800);
    const taken = rig.pose.targetX;
    glide.update(0.05);
    expect(rig.pose.targetX).toBe(taken);
  });

  it('comes up from the nest first', () => {
    const { shown, glide } = setup('slice');
    glide.lookAt(100, 100);
    expect(shown).toEqual(['garden']);
  });
});
