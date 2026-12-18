import { inSlice, milkingSlots, poseOf, slotOf, trailGlows } from '@app/scene/feedbackPlaces';
import {
  ANT_CLIP_TEND,
  ANT_CLIP_WALK,
  createRenderSnapshot,
  SNAPSHOT_POSE_FLOATS,
  SNAPSHOT_VISUAL_BYTES,
} from '@domain/sim/RenderSnapshot';
import { REGION_NEST, REGION_PLANT, REGION_SURFACE } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';

function snapshot() {
  const snap = createRenderSnapshot(4);
  const ants = [
    [11, REGION_PLANT, ANT_CLIP_TEND],
    [12, REGION_SURFACE, ANT_CLIP_WALK],
    [13, REGION_NEST, ANT_CLIP_TEND],
    [14, REGION_SURFACE, ANT_CLIP_TEND],
  ] as const;
  ants.forEach(([id, region, clip], i) => {
    snap.antId[i] = id;
    snap.antVisual[i * SNAPSHOT_VISUAL_BYTES] = region;
    snap.antVisual[i * SNAPSHOT_VISUAL_BYTES + 2] = clip;
    snap.antPose.set([i, i * 2, i * 3], i * SNAPSHOT_POSE_FLOATS);
  });
  snap.antCount = ants.length;
  return snap;
}

describe('feedbackPlaces (M5-02)', () => {
  it('finds the ants milking aphids in the garden, on plants too, not in the nest', () => {
    const out = new Int32Array(4);
    const count = milkingSlots(snapshot(), out);
    expect([...out.subarray(0, count)]).toEqual([0, 3]);
    expect(milkingSlots(snapshot(), new Int32Array(1))).toBe(1);
  });

  it('finds a hatched ant by its id, where it is drawn and its place', () => {
    const snap = snapshot();
    expect(slotOf(snap, 13)).toBe(2);
    expect(slotOf(snap, 99)).toBe(-1);
    expect(inSlice(snap, 2)).toBe(true);
    expect(inSlice(snap, 0)).toBe(false);
    expect([...poseOf(snap, 2, new Float32Array(3))]).toEqual([2, 4, 6]);
  });

  it('runs a light along a trail from its entrance end, later the farther', () => {
    const glows = trailGlows([0, 0, 10, 0, 10, 10], 5, 50, 40);
    const at = [];
    for (let i = 0; i < glows.length; i += 3) at.push(glows.slice(i, i + 3));
    expect(at).toEqual([
      [0, 0, 0],
      [5, 0, 0.1],
      [10, 0, 0.2],
      [10, 5, 0.3],
      [10, 10, 0.4],
    ]);
    expect(trailGlows([0, 0, 100, 0], 5, 50, 3).length).toBe(9);
    expect(trailGlows([0, 0], 5, 50, 3)).toEqual([]);
  });
});
