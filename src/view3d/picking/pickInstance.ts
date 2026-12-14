import type { Matrix4 } from '../gfx/three';

/** Where an instance's position and scale sit in a crowd's instance floats. */
export interface InstanceLayout {
  /** Floats per instance. */
  readonly stride: number;
  /** Offset of the scale float; the position is the first three. */
  readonly scaleAt: number;
}

/** A pick on screen: the pointer and the target sizes, in pixels. */
export interface PickTarget {
  readonly ndcX: number;
  readonly ndcY: number;
  readonly widthPx: number;
  readonly heightPx: number;
  /** An ant counts as hit within this many pixels of its centre, however small it is drawn… */
  readonly minRadiusPx: number;
  /** …or within its own drawn size: half its length at scale 1 (mm). */
  readonly bodyRadiusMm: number;
}

/**
 * The instance drawn nearest the pointer, or −1 (docs/ARCHITECTURE.md "Pillanatkép",
 * picking): each instance's interpolated position, as drawn in the last frame, projected
 * with `toClip` (projection × view × the crowd's world matrix). Ants are tiny, so the hit
 * circle is at least `minRadiusPx` wide; closer in, the drawn body counts. Ants behind the
 * camera are skipped. A few hundred projections per click or pointer move: no spatial index
 * needed at this size.
 */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
export function pickInstance(
  instances: Float32Array,
  count: number,
  layout: InstanceLayout,
  toClip: Matrix4,
  /** The projection's y scale (`projectionMatrix.elements[5]`): 1 / tan(fov / 2). */
  focalY: number,
  target: PickTarget,
  /** Gets how far (px) the hit is from the pointer, to compare several crowds (M1-11). */
  hit?: { px: number },
): number {
  const e = toClip.elements;
  const halfW = target.widthPx / 2;
  const halfH = target.heightPx / 2;
  let best = -1;
  let bestPx = Number.POSITIVE_INFINITY;
  for (let n = 0; n < count; n++) {
    const o = n * layout.stride;
    const x = instances[o] ?? 0;
    const y = instances[o + 1] ?? 0;
    const z = instances[o + 2] ?? 0;
    const w = (e[3] ?? 0) * x + (e[7] ?? 0) * y + (e[11] ?? 0) * z + (e[15] ?? 0);
    if (w <= 0) continue;
    const cx = (e[0] ?? 0) * x + (e[4] ?? 0) * y + (e[8] ?? 0) * z + (e[12] ?? 0);
    const cy = (e[1] ?? 0) * x + (e[5] ?? 0) * y + (e[9] ?? 0) * z + (e[13] ?? 0);
    const px = Math.hypot((cx / w - target.ndcX) * halfW, (cy / w - target.ndcY) * halfH);
    const scale = instances[o + layout.scaleAt] ?? 1;
    const bodyPx = ((target.bodyRadiusMm * scale * focalY) / w) * halfH;
    if (px <= Math.max(target.minRadiusPx, bodyPx) && px < bestPx) {
      best = n;
      bestPx = px;
    }
  }
  if (hit) hit.px = bestPx;
  return best;
}
