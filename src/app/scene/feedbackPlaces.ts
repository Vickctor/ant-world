import {
  ANT_CLIP_TEND,
  type RenderSnapshot,
  SNAPSHOT_POSE_FLOATS,
  SNAPSHOT_VISUAL_BYTES,
} from '@domain/sim/RenderSnapshot';
import { REGION_NEST, shownRegion } from '@domain/world/Region';

/**
 * Where the feedback lights go (M5-02): plain functions over the snapshot and a trail's line,
 * so they are easy to test.
 */

/** Writes the slots of the ants milking aphids now (drawn in the garden) into `out`; their count. */
export function milkingSlots(snapshot: RenderSnapshot, out: Int32Array): number {
  let count = 0;
  for (let i = 0; i < snapshot.antCount && count < out.length; i++) {
    const v = i * SNAPSHOT_VISUAL_BYTES;
    if (snapshot.antVisual[v + 2] !== ANT_CLIP_TEND) continue;
    if (shownRegion(snapshot.antVisual[v] ?? 0) === REGION_NEST) continue;
    out[count++] = i;
  }
  return count;
}

/** The slot of ant `antId` in the snapshot, or −1. */
export function slotOf(snapshot: RenderSnapshot, antId: number): number {
  for (let i = 0; i < snapshot.antCount; i++) {
    if (snapshot.antId[i] === antId) return i;
  }
  return -1;
}

/** Whether slot `i` is drawn in the nest slice. */
export function inSlice(snapshot: RenderSnapshot, i: number): boolean {
  return shownRegion(snapshot.antVisual[i * SNAPSHOT_VISUAL_BYTES] ?? 0) === REGION_NEST;
}

/** Slot `i`'s position (mm) into `out`. */
export function poseOf(snapshot: RenderSnapshot, i: number, out: Float32Array): Float32Array {
  const p = i * SNAPSHOT_POSE_FLOATS;
  out[0] = snapshot.antPose[p] ?? 0;
  out[1] = snapshot.antPose[p + 1] ?? 0;
  out[2] = snapshot.antPose[p + 2] ?? 0;
  return out;
}

/**
 * Glows along a trail's line, `stepMm` apart from its entrance end, each lit when a light
 * running at `mmPerS` reaches it: x, z, delay (s) for each, at most `most` of them.
 */
export function trailGlows(
  points: readonly number[],
  stepMm: number,
  mmPerS: number,
  most: number,
): number[] {
  const glows: number[] = [];
  let walked = 0;
  let next = 0;
  for (let i = 0; i + 3 < points.length && glows.length / 3 < most; i += 2) {
    const [x0, z0, x1, z1] = [
      points[i] ?? 0,
      points[i + 1] ?? 0,
      points[i + 2] ?? 0,
      points[i + 3] ?? 0,
    ];
    const length = Math.hypot(x1 - x0, z1 - z0);
    while (next <= walked + length && glows.length / 3 < most) {
      const t = length > 0 ? (next - walked) / length : 0;
      glows.push(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, next / mmPerS);
      next += stepMm;
    }
    walked += length;
  }
  return glows;
}
