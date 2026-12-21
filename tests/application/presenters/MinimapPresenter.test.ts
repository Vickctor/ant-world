import { CameraController } from '@application/controllers/CameraController';
import { MinimapPresenter } from '@application/presenters/MinimapPresenter';
import { SnapshotBuffer } from '@application/SnapshotBuffer';
import { PREY_KINDS } from '@domain/prey/PreyBalance';
import {
  ANT_CLIP_DEAD,
  ANT_CLIP_WALK,
  SNAPSHOT_POSE_FLOATS,
  SNAPSHOT_VISUAL_BYTES,
} from '@domain/sim/RenderSnapshot';
import { REGION_NEST, REGION_SURFACE } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';
import { fakePort } from '../../support/fakePort';

const LAYOUT = { halfMm: 2_000, innerHalfMm: 500, entranceX: 10, entranceZ: -20 } as const;

/** A snapshot with ants (or insects) at these places: [x, z, region, caste byte, clip]. */
function snapshot(rows: readonly (readonly [number, number, number, number, number])[]) {
  const buffer = new SnapshotBuffer(8);
  const s = buffer.beginWrite();
  s.antCount = rows.length;
  rows.forEach(([x, z, region, caste, clip], slot) => {
    s.antPose[slot * SNAPSHOT_POSE_FLOATS] = x;
    s.antPose[slot * SNAPSHOT_POSE_FLOATS + 2] = z;
    s.antVisual.set([region, caste, clip, 0], slot * SNAPSHOT_VISUAL_BYTES);
  });
  buffer.endWrite();
  return buffer;
}

function setup(clear: number) {
  // A 4 m forest in 8 regions of 50 cm, its middle 1 m the inner forest (2 × 2 regions).
  const levels = new Uint8Array(64);
  levels[0] = 1;
  levels[1] = 2;
  const port = fakePort({
    Sight: {
      version: 1,
      side: 4,
      clear: new Float32Array(16).fill(clear),
      explored: new Float32Array(16).fill(1),
      far: { version: 1, side: 8, levels },
    },
    Squads: {
      ...{ version: 0, idle: 0, guards: 0, free: 0, resting: 0 },
      squads: [{ slot: 2, x: 300, z: 400 }],
      posts: [{ slot: 1, x: -100, z: 50 }],
    },
    Food: { version: 0, items: [{ x: 5, z: 6 }] },
  });
  const ants = snapshot([
    [1_200, 30, REGION_SURFACE, 1, ANT_CLIP_WALK],
    [0, 0, REGION_NEST, 1, ANT_CLIP_WALK],
    [40, 40, REGION_SURFACE, 1, ANT_CLIP_DEAD],
  ]);
  const prey = snapshot([
    [-700, 800, REGION_SURFACE, PREY_KINDS.indexOf('beetle'), ANT_CLIP_WALK],
    [900, -900, REGION_SURFACE, PREY_KINDS.indexOf('spider'), ANT_CLIP_WALK],
    [0, 0, 255, PREY_KINDS.indexOf('larva'), ANT_CLIP_WALK],
  ]);
  const camera = new CameraController();
  const presenter = new MinimapPresenter({ port, ants, prey, camera }, LAYOUT);
  presenter.refresh();
  return { presenter, camera, model: () => presenter.getSnapshot() };
}

describe('MinimapPresenter', () => {
  it('shows the explored forest, the 2 m forest as seen now where it is clear', () => {
    const { model } = setup(1);
    expect(model().available).toBe(true);
    expect(model().side).toBe(8);
    expect([model().levels[0], model().levels[1], model().levels[2]]).toEqual([1, 2, 0]);
    // The inner forest's regions: rows and columns 3 and 4.
    expect([model().levels[3 * 8 + 3], model().levels[4 * 8 + 4]]).toEqual([2, 2]);
    expect(setup(0).model().levels[3 * 8 + 3]).toBe(1);
  });

  it('puts on it the living ants outside, the food, the insects seen, the spider, squads and posts', () => {
    const { model } = setup(1);
    expect(model().ants).toEqual([1_200, 30]);
    expect(model().food).toEqual([5, 6]);
    expect(model().insects).toEqual([-700, 800]);
    expect(model().spider).toEqual({ x: 900, z: -900 });
    expect(model().squads).toEqual([{ slot: 2, x: 300, z: 400 }]);
    expect(model().posts).toEqual([{ x: -100, z: 50 }]);
  });

  it('marks where the camera looks, and sends it on a click', () => {
    const { presenter, camera, model } = setup(1);
    expect(model().camera).toBeNull();
    const sent: number[] = [];
    camera.attach({ focusX: 7, focusZ: 8, lookAt: (x, z) => sent.push(x, z) });
    presenter.refresh();
    expect(model().camera).toEqual({ x: 7, z: 8 });
    camera.lookAt(-3, 4);
    expect(sent).toEqual([-3, 4]);
  });

  it('stays away without the 20 m forest', () => {
    const port = fakePort({ Sight: null, Squads: null });
    const buffer = new SnapshotBuffer(1);
    const camera = new CameraController();
    const presenter = new MinimapPresenter({ port, ants: buffer, prey: buffer, camera }, LAYOUT);
    presenter.refresh();
    expect(presenter.getSnapshot().available).toBe(false);
  });
});
