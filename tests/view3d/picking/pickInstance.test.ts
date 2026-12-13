import { pickInstance } from '@view3d/picking/pickInstance';
import { Matrix4, PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';

const LAYOUT = { stride: 4, scaleAt: 3 };
const VIEW = { widthPx: 800, heightPx: 600 };

/** A camera 100 mm above the origin, looking straight down (−y), 800 × 600 px. */
function camera(): PerspectiveCamera {
  const c = new PerspectiveCamera(35, VIEW.widthPx / VIEW.heightPx, 5, 8_000);
  c.position.set(0, 100, 0);
  c.up.set(0, 0, -1);
  c.lookAt(0, 0, 0);
  c.updateMatrixWorld();
  return c;
}

function pick(points: number[][], ndcX: number, ndcY: number, minRadiusPx = 14, c = camera()) {
  const instances = new Float32Array(
    points.flatMap(([x = 0, y = 0, z = 0, s = 1]) => [x, y, z, s]),
  );
  const toClip = new Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
  return pickInstance(
    instances,
    points.length,
    LAYOUT,
    toClip,
    c.projectionMatrix.elements[5] ?? 1,
    {
      ndcX,
      ndcY,
      ...VIEW,
      minRadiusPx,
      bodyRadiusMm: 3,
    },
  );
}

/** Pixels per mm on the ground at 100 mm, for this camera. */
const PX_PER_MM = 300 / (100 * Math.tan((17.5 * Math.PI) / 180));

describe('pickInstance', () => {
  it('picks the instance drawn nearest the pointer', () => {
    const points = [
      [10, 0, 0],
      [0, 0, 0],
      [-10, 0, 0],
    ];
    expect(pick(points, 0, 0)).toBe(1);
    expect(pick(points, (10 * PX_PER_MM) / 400, 0)).toBe(0);
  });

  it('hits a tiny ant within the minimum radius, and misses beyond it', () => {
    // Far away, the body is a few pixels: the 14 px circle decides.
    const far = new PerspectiveCamera(35, VIEW.widthPx / VIEW.heightPx, 5, 8_000);
    far.position.set(0, 1_000, 0);
    far.up.set(0, 0, -1);
    far.lookAt(0, 0, 0);
    far.updateMatrixWorld();
    expect(pick([[0, 0, 0]], 12 / 400, 0, 14, far)).toBe(0);
    expect(pick([[0, 0, 0]], 16 / 400, 0, 14, far)).toBe(-1);
  });

  it('counts the whole drawn body when the ant is close and large on screen', () => {
    // At 100 mm, 3 mm of body is about 28 px: a pointer 22 px off still hits it.
    expect(3 * PX_PER_MM).toBeGreaterThan(25);
    expect(pick([[0, 0, 0]], 22 / 400, 0)).toBe(0);
    // A larger ant (the queen) reaches further.
    expect(pick([[0, 0, 0, 1.6]], 40 / 400, 0)).toBe(0);
    expect(pick([[0, 0, 0, 1]], 40 / 400, 0)).toBe(-1);
  });

  it('skips ants behind the camera', () => {
    expect(pick([[0, 200, 0]], 0, 0)).toBe(-1);
  });
});
