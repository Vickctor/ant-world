import type { DiggingInfo } from '@application/diggingInfo';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  LineBasicNodeMaterial,
  LineSegments,
} from '../gfx/three';

/**
 * A rectangle of the slice in grid voxels (x across, y up), corners inclusive; a chamber's
 * (M3-02, with a purpose) is the ellipse inside it.
 */
export interface DigRect {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  readonly purpose?: string | null;
}

/** Line segments round one outline: four edges of a rectangle, or an ellipse's arcs. */
const SEGMENTS = 24;
/** Two points of three floats per segment. */
const FLOATS_PER_RECT = SEGMENTS * 6;
/** Off the cut face towards the camera, so the soil never hides a line (mm). */
const LIFT_MM = 0.3;
/** The mark dug now, the ones waiting, and the one being drawn. */
const NOW = new Color(1, 0.78, 0.25);
const WAITING = new Color(0.85, 0.85, 0.8);
const AIM = new Color(1, 1, 1);
const RENDER_ORDER = 9;

/**
 * The player's dig marks on the nest slice's cut face (M3-01): an outline for each, the one
 * dug now in amber, the others pale; and while one is being drawn, its outline. Rebuilt only
 * when the marks or the soil change; two draws however many marks there are.
 */
export class DigMarkView {
  readonly object = new Group();
  readonly #voxelMm: number;
  readonly #faceZ: number;
  readonly #marks: LineSegments;
  readonly #aim: LineSegments;
  readonly #positions: Float32Array;
  readonly #colors: Float32Array;
  readonly #aimPositions = new Float32Array(FLOATS_PER_RECT);
  #version = -1;

  /** `faceZ`: the cut face's z in the slice's space (mm); `maxMarks`: how many may be drawn. */
  constructor(voxelMm: number, faceZ: number, maxMarks: number) {
    this.#voxelMm = voxelMm;
    this.#faceZ = faceZ + LIFT_MM;
    this.object.name = 'DigMarks';
    this.#positions = new Float32Array(maxMarks * FLOATS_PER_RECT);
    this.#colors = new Float32Array(maxMarks * FLOATS_PER_RECT);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(this.#positions, 3));
    geometry.setAttribute('color', new BufferAttribute(this.#colors, 3));
    geometry.setDrawRange(0, 0);
    this.#marks = new LineSegments(geometry, lineMaterial(null));
    const aimGeometry = new BufferGeometry();
    aimGeometry.setAttribute('position', new BufferAttribute(this.#aimPositions, 3));
    this.#aim = new LineSegments(aimGeometry, lineMaterial(AIM));
    for (const lines of [this.#marks, this.#aim]) {
      lines.renderOrder = RENDER_ORDER;
      lines.frustumCulled = false;
      this.object.add(lines);
    }
    this.#aim.visible = false;
  }

  /** Follows the marks; a no-op while their version stays. */
  sync(info: DiggingInfo | null): void {
    const version = info?.version ?? -1;
    if (version === this.#version) return;
    this.#version = version;
    const marks = info?.marks ?? [];
    const count = Math.min(marks.length, this.#positions.length / FLOATS_PER_RECT);
    for (let m = 0; m < count; m++) {
      const mark = marks[m];
      if (!mark) continue;
      this.#outline(mark, this.#positions, m * FLOATS_PER_RECT);
      const color = m === 0 ? NOW : WAITING;
      for (let v = 0; v < FLOATS_PER_RECT; v += 3) {
        this.#colors.set([color.r, color.g, color.b], m * FLOATS_PER_RECT + v);
      }
    }
    const geometry = this.#marks.geometry;
    geometry.setDrawRange(0, count * SEGMENTS * 2);
    markUpdated(geometry);
  }

  /** The outline of the mark being drawn; null hides it. */
  aim(rect: DigRect | null): void {
    this.#aim.visible = rect !== null;
    if (!rect) return;
    this.#outline(rect, this.#aimPositions, 0);
    markUpdated(this.#aim.geometry);
  }

  dispose(): void {
    for (const lines of [this.#marks, this.#aim]) {
      lines.geometry.dispose();
      (lines.material as LineBasicNodeMaterial).dispose();
    }
  }

  /** The outline round the outside of the mark's voxels: its rectangle, or its ellipse. */
  #outline(rect: DigRect, out: Float32Array, at: number): void {
    const v = this.#voxelMm;
    const left = Math.min(rect.x0, rect.x1) * v;
    const right = (Math.max(rect.x0, rect.x1) + 1) * v;
    const bottom = Math.min(rect.y0, rect.y1) * v;
    const top = (Math.max(rect.y0, rect.y1) + 1) * v;
    const round = rect.purpose != null;
    for (let k = 0; k < SEGMENTS; k++) {
      const o = at + k * 6;
      outlinePoint(round, left, right, bottom, top, k / SEGMENTS, out, o);
      outlinePoint(round, left, right, bottom, top, (k + 1) / SEGMENTS, out, o + 3);
      out[o + 2] = this.#faceZ;
      out[o + 5] = this.#faceZ;
    }
  }
}

/** The point at `t` (0 … 1) round a rectangle's edges or round the ellipse inside it. */
function outlinePoint(
  round: boolean,
  left: number,
  right: number,
  bottom: number,
  top: number,
  t: number,
  out: Float32Array,
  o: number,
): void {
  const cx = (left + right) / 2;
  const cy = (bottom + top) / 2;
  const rx = (right - left) / 2;
  const ry = (top - bottom) / 2;
  if (round) {
    out[o] = cx + rx * Math.cos(t * 2 * Math.PI);
    out[o + 1] = cy + ry * Math.sin(t * 2 * Math.PI);
    return;
  }
  // Round the rectangle's four edges, a quarter of `t` each.
  const side = Math.min(3, Math.floor(t * 4));
  const f = t * 4 - side;
  const xs = [left + f * 2 * rx, right, right - f * 2 * rx, left];
  const ys = [bottom, bottom + f * 2 * ry, top, top - f * 2 * ry];
  out[o] = xs[side] ?? left;
  out[o + 1] = ys[side] ?? bottom;
}

function lineMaterial(color: Color | null): LineBasicNodeMaterial {
  const made = new LineBasicNodeMaterial();
  if (color) made.color = color;
  else made.vertexColors = true;
  made.transparent = true;
  made.opacity = 0.95;
  made.depthTest = false;
  made.depthWrite = false;
  made.fog = false;
  return made;
}

function markUpdated(geometry: BufferGeometry): void {
  const position = geometry.getAttribute('position');
  position.needsUpdate = true;
  const color = geometry.getAttribute('color');
  if (color) color.needsUpdate = true;
}
