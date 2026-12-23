import { CrowdLod, type CrowdLodOptions } from '@view3d/crowd/CrowdLod';
import { PerspectiveCamera } from '@view3d/gfx/three';
import { describe, expect, it } from 'vitest';

const OPTIONS: CrowdLodOptions = { handoverPx: [60, 18], hysteresis: 0.15, bodyMm: 4, marginMm: 4 };
const HEIGHT_PX = 800;

/** A camera at the origin looking down −z, 45° tall; the crowd's space is the world's. */
function view(options = OPTIONS) {
  const camera = new PerspectiveCamera(45, 1, 1, 10_000);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  const toClip = camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse);
  const lod = new CrowdLod(options, 3, 4);
  lod.begin(toClip, camera, HEIGHT_PX);
  return { lod };
}

/** The depth (mm) at which a 4 mm ant is drawn `px` long with this camera. */
function depthFor(px: number): number {
  const focal = 1 / Math.tan((45 * Math.PI) / 360);
  return (OPTIONS.bodyMm * focal * (HEIGHT_PX / 2)) / px;
}

describe('CrowdLod', () => {
  it('picks the level by the drawn size', () => {
    const { lod } = view();
    expect(lod.levelOf(0, 0, 0, -depthFor(100))).toBe(0);
    expect(lod.levelOf(1, 0, 0, -depthFor(30))).toBe(1);
    expect(lod.levelOf(2, 0, 0, -depthFor(5))).toBe(2);
  });

  it('switches only once past the handover by the hysteresis', () => {
    const { lod } = view();
    expect(lod.levelOf(0, 0, 0, -depthFor(70))).toBe(0);
    // Just below the handover (60 px): still the full model…
    expect(lod.levelOf(0, 0, 0, -depthFor(55))).toBe(0);
    // …until 15 % below it.
    expect(lod.levelOf(0, 0, 0, -depthFor(50))).toBe(1);
    // Back up just over it: stays at the middle level until 15 % above.
    expect(lod.levelOf(0, 0, 0, -depthFor(65))).toBe(1);
    expect(lod.levelOf(0, 0, 0, -depthFor(70))).toBe(0);
    expect(lod.shownAt(0)).toBe(0);
  });

  it('always draws the ant the camera is with, in full', () => {
    const { lod } = view({ ...OPTIONS, always: true });
    expect(lod.levelOf(0, 0, 0, 1)).toBe(0);
  });

  it('leaves out the ants behind the camera or beside the view', () => {
    const { lod } = view();
    expect(lod.levelOf(0, 0, 0, 50)).toBe(-1);
    const depth = depthFor(30);
    const edge = depth * Math.tan((45 * Math.PI) / 360);
    expect(lod.levelOf(1, 0, edge * 1.5, -depth)).toBe(-1);
    expect(lod.levelOf(2, edge * 1.5, 0, -depth)).toBe(-1);
    // Within the margin past the edge it still counts (it sticks into the view).
    expect(lod.levelOf(3, 0, edge + 1, -depth)).toBe(1);
    expect(lod.shownAt(1)).toBe(-1);
  });

  it('starts an ant newly in view at the level its size asks for', () => {
    const { lod } = view();
    expect(lod.levelOf(0, 0, 0, 50)).toBe(-1);
    expect(lod.levelOf(0, 0, 0, -depthFor(55))).toBe(1);
  });
});
