import type { DirectionalLight } from '@view3d/gfx/three';
import { LightingRig } from '@view3d/scene/LightingRig';
import { describe, expect, it } from 'vitest';

const AIM = {
  target: [0, 0, 0],
  sunOffset: [260, 620, 330],
  shadowHalfExtentMm: 600,
} as const;
const MAP = 1_024;

function rig(shadowEveryNthFrame = 1): {
  readonly rig: LightingRig;
  readonly sun: DirectionalLight;
} {
  const made = new LightingRig({ shadowMapSize: MAP, shadowEveryNthFrame }, AIM);
  return { rig: made, sun: made.object.children[0] as DirectionalLight };
}

describe('LightingRig.frame', () => {
  it('draws the shadow over what the camera looks at: small and sharp from close', () => {
    const { rig: made, sun } = rig();
    made.frame({ x: 300, y: 2, z: -200, distance: 60 });
    const close = sun.shadow.camera.right;
    expect(close).toBeLessThan(80);
    expect(sun.target.position.x).toBeCloseTo(300, 0);
    expect(sun.target.position.z).toBeCloseTo(-200, 0);
    made.frame({ x: 0, y: 0, z: 0, distance: 620 });
    expect(sun.shadow.camera.right).toBeGreaterThan(close * 4);
    made.frame({ x: 0, y: 0, z: 0, distance: 48_000 });
    expect(sun.shadow.camera.right).toBe(AIM.shadowHalfExtentMm);
  });

  it('moves in whole texels of the shadow map, and keeps the sun’s direction', () => {
    const { rig: made, sun } = rig();
    made.frame({ x: 10, y: 0, z: 0, distance: 200 });
    const at = sun.target.position.clone();
    const direction = sun.position.clone().sub(at);
    const texel = (2 * sun.shadow.camera.right) / MAP;
    made.frame({ x: 10 + texel * 7.3, y: 0, z: 0, distance: 200 });
    const moved = sun.target.position.clone().sub(at);
    const across = direction.clone().set(direction.z, 0, -direction.x).normalize();
    const steps = moved.dot(across) / texel;
    expect(steps).toBeCloseTo(Math.round(steps), 5);
    expect(sun.position.clone().sub(sun.target.position).distanceTo(direction)).toBeLessThan(1e-6);
  });

  it('redraws the shadow on its own frames only while the camera pans, and at once on a new aim', () => {
    const { rig: made, sun } = rig(2);
    // Setting `needsUpdate` is asking for a drawing, which three.js clears again.
    const drawn = (): boolean => {
      const due = sun.shadow.needsUpdate;
      sun.shadow.needsUpdate = false;
      return due;
    };
    made.frame({ x: 0, y: 0, z: 0, distance: 200 });
    drawn();
    const redrawn = [1, 2, 3, 4, 5, 6].map((frame) => {
      made.frame({ x: frame * 5, y: 0, z: 0, distance: 200 });
      made.update(frame, 1 / 60);
      return drawn();
    });
    expect(redrawn).toEqual([false, true, false, true, false, true]);
    made.aim(AIM);
    expect(drawn()).toBe(true);
  });
});
