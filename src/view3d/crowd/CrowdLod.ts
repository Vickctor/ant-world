import type { Camera, Matrix4 } from '../gfx/three';
import type { CrowdSorter } from './SnapshotCrowdWriter';

/** When an ant's level of detail changes (M1-11, ADR-0029). */
export interface CrowdLodOptions {
  /**
   * An ant's drawn length (px, at scale 1) where one level hands over to the next coarser
   * one: `[0 → 1, 1 → 2]`. Bigger than the first, the full model; smaller than the last, the
   * simplest.
   */
  readonly handoverPx: readonly number[];
  /**
   * Share of a handover an ant must pass beyond it before it switches (hysteresis), so one at
   * the border does not flicker between two models as the camera moves a little.
   */
  readonly hysteresis: number;
  /** At most this many ants get the finest model (MR-03); all when left out. */
  readonly mostFinest?: number;
  /** The one ant the camera is with: always drawn, and finest, though its middle is behind it. */
  readonly always?: boolean;
  /** An ant's length at scale 1 (mm). */
  readonly bodyMm: number;
  /** Kept in view this far (mm) beyond the screen's edges: an ant sticks out of its centre. */
  readonly marginMm: number;
}

/**
 * Sorts a crowd's ants for drawing (M1-11, ADR-0029): leaves out the ones outside the camera's
 * view, and gives the others a level of detail by how big they are drawn, with hysteresis per
 * ant. `begin` takes the frame's camera; `levelOf` is then a few multiplications per ant and
 * allocates nothing.
 */
export class CrowdLod implements CrowdSorter {
  readonly #options: CrowdLodOptions;
  readonly #levels: number;
  /** Each snapshot slot's level in the last frame; −1: not drawn then. */
  readonly #level: Int8Array;
  /** Projection × view × the crowd's world matrix, column-major. */
  #m: ArrayLike<number> = [];
  /** Drawn pixels per mm at a depth of 1 mm: half the viewport's height × the focal length. */
  #pxAtUnitDepth = 0;
  /** Ants given the finest model in this frame, and how many may be. */
  #finest = 0;
  readonly #mostFinest: number;
  /** How much clip x and y change per mm at most. */
  #rowX = 0;
  #rowY = 0;

  constructor(options: CrowdLodOptions, levels: number, capacity: number) {
    this.#options = options;
    this.#mostFinest = options.mostFinest ?? Number.POSITIVE_INFINITY;
    this.#levels = Math.max(1, levels);
    this.#level = new Int8Array(capacity).fill(-1);
  }

  /**
   * The frame's view: `toClip` = projection × view × the crowd's world matrix (the caller's,
   * reused), `camera` for its focal length, `heightPx` the viewport's.
   */
  begin(toClip: Matrix4, camera: Camera, heightPx: number): void {
    const e = toClip.elements;
    this.#m = e;
    this.#finest = 0;
    this.#rowX = Math.hypot(e[0] ?? 0, e[4] ?? 0, e[8] ?? 0);
    this.#rowY = Math.hypot(e[1] ?? 0, e[5] ?? 0, e[9] ?? 0);
    this.#pxAtUnitDepth = (camera.projectionMatrix.elements[5] ?? 1) * (heightPx / 2);
  }

  /** The level ant slot `slot` was drawn at last, or −1. */
  shownAt(slot: number): number {
    return this.#level[slot] ?? -1;
  }

  levelOf(slot: number, x: number, y: number, z: number): number {
    if (this.#options.always) return 0;
    const e = this.#m;
    const w = (e[3] ?? 0) * x + (e[7] ?? 0) * y + (e[11] ?? 0) * z + (e[15] ?? 0);
    if (!this.#inView(x, y, z, w)) {
      this.#level[slot] = -1;
      return -1;
    }
    const sizePx = (this.#options.bodyMm * this.#pxAtUnitDepth) / w;
    let level = this.#pick(this.#level[slot] ?? -1, sizePx);
    // The finest model is for a few: the ants after them get the next one.
    if (level === 0 && this.#levels > 1 && this.#finest >= this.#mostFinest) level = 1;
    if (level === 0) this.#finest++;
    this.#level[slot] = level;
    return level;
  }

  /** Is (x, y, z), at clip `w`, in front of the camera and within the margin of its view? */
  #inView(x: number, y: number, z: number, w: number): boolean {
    const { marginMm } = this.#options;
    if (w <= 0) return false;
    const e = this.#m;
    const cx = (e[0] ?? 0) * x + (e[4] ?? 0) * y + (e[8] ?? 0) * z + (e[12] ?? 0);
    const cy = (e[1] ?? 0) * x + (e[5] ?? 0) * y + (e[9] ?? 0) * z + (e[13] ?? 0);
    // Clip x and y run from −w to w; a step of `marginMm` moves them at most this much.
    const reachX = w + marginMm * this.#rowX;
    const reachY = w + marginMm * this.#rowY;
    return Math.abs(cx) <= reachX && Math.abs(cy) <= reachY;
  }

  /** The level for an ant drawn `sizePx` long that was at `was` (−1: freshly in view). */
  #pick(was: number, sizePx: number): number {
    const { handoverPx, hysteresis } = this.#options;
    const top = this.#levels - 1;
    if (was < 0) {
      let level = 0;
      while (level < top && sizePx < (handoverPx[level] ?? 0)) level++;
      return level;
    }
    let level = Math.min(was, top);
    while (level > 0 && sizePx > (handoverPx[level - 1] ?? 0) * (1 + hysteresis)) level--;
    while (level < top && sizePx < (handoverPx[level] ?? 0) * (1 - hysteresis)) level++;
    return level;
  }
}
