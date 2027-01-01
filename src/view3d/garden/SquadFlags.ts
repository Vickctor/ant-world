import {
  BufferAttribute,
  BufferGeometry,
  type Camera,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  Vector3,
} from '../gfx/three';
import type { HeightAt } from '../picking/GroundPicker';

/** The pole and the pennant (mm): over the grass, and seen from the garden's far view. */
const POLE_MM = 46;
const POLE_RADIUS_MM = 0.9;
const POLE_COLOR = 0x6b4a2b;
const PENNANT = { top: 45, bottom: 25, length: 26 } as const;
/** The cloth's folds. */
const FOLDS = { pieces: 14, waves: 1.6, deepMm: 3 } as const;
/** A click this near the flag on the screen means it (px). */
const REACH_PX = 14;
/**
 * The pole is taken from this height up (mm): its foot stands on the food or the plant the squad
 * was sent to, and a click there means that thing, not the flag.
 */
const GRIP_FROM_MM = 18;
/** The selected squad's flag is this much bigger. */
const SELECTED_SCALE = 1.3;
/** From farther than this (mm) a flag grows, to look as big as from here: it shows across the forest. */
const FULL_SIZE_MM = 1_400;
/** The pennant's middle line, from the pole out to its tip (mm). */
const PENNANT_AXIS = [
  0,
  (PENNANT.top + PENNANT.bottom) / 2,
  PENNANT.length,
  (PENNANT.top + PENNANT.bottom) / 2,
] as const;
const RENDER_ORDER = 11;

/** A squad's flag: its slot, and where it stands (mm). */
export interface FlagAt {
  readonly slot: number;
  readonly x: number;
  readonly z: number;
}

/** A viewport in pixels. */
export interface ViewportPx {
  readonly widthPx: number;
  readonly heightPx: number;
}

/**
 * A flag where each of the player's squads was sent (MS-05b, ADR-0064), in the squad's colour, and
 * where a guard post is (MS-10).
 * Drawn over the grass, so it always shows; a click on it picks the squad. Two draws each.
 */
export class SquadFlags {
  readonly object = new Group();
  readonly #heightAt: HeightAt;
  readonly #flags: readonly Group[];
  readonly #pole = pole();
  readonly #pennant = pennant();
  readonly #materials: readonly MeshBasicNodeMaterial[];
  readonly #a = new Vector3();
  readonly #b = new Vector3();
  #selected: number | null = null;

  /** `colors`: a flag for each slot, from 1. */
  constructor(heightAt: HeightAt, colors: readonly Color[]) {
    this.#heightAt = heightAt;
    this.object.name = 'SquadFlags';
    const wood = material(new Color(POLE_COLOR));
    const cloths = colors.map(material);
    this.#materials = [wood, ...cloths];
    this.#flags = cloths.map((cloth) => {
      const flag = new Group();
      for (const mesh of [new Mesh(this.#pole, wood), new Mesh(this.#pennant, cloth)]) {
        mesh.renderOrder = RENDER_ORDER;
        flag.add(mesh);
      }
      flag.visible = false;
      this.object.add(flag);
      return flag;
    });
  }

  /** Puts a flag up for each of `squads` and takes the others down. */
  sync(squads: readonly FlagAt[], selected: number | null): void {
    this.#flags.forEach((flag, k) => {
      const squad = squads.find(({ slot }) => slot === k + 1);
      flag.visible = squad !== undefined;
      if (!squad) return;
      flag.position.set(squad.x, this.#heightAt(squad.x, squad.z), squad.z);
    });
    this.#selected = selected;
  }

  /** Once per frame: each flag's size, seen from `eye` (M8-28). */
  lookFrom(eye: Vector3): void {
    this.#flags.forEach((flag, k) => {
      if (!flag.visible) return;
      const size = k + 1 === this.#selected ? SELECTED_SCALE : 1;
      flag.scale.setScalar(size * farScale(flag.position.distanceTo(eye)));
    });
  }

  /** The slot of the flag drawn at (ndcX, ndcY), or null: its upper pole or its pennant. */
  pick(camera: Camera, ndcX: number, ndcY: number, view: ViewportPx): number | null {
    let best: number | null = null;
    let nearest = REACH_PX;
    this.#flags.forEach((flag, k) => {
      if (!flag.visible) return;
      const away = Math.min(
        this.#segmentPx(flag, camera, [0, GRIP_FROM_MM, 0, POLE_MM], ndcX, ndcY, view),
        this.#segmentPx(flag, camera, PENNANT_AXIS, ndcX, ndcY, view),
      );
      if (away > nearest) return;
      nearest = away;
      best = k + 1;
    });
    return best;
  }

  /**
   * How far (px) the click is from the segment of `flag` from (x0, y0) to (x1, y1) (mm, in the
   * flag's own frame); infinite when it is behind the camera.
   */
  #segmentPx(
    flag: Group,
    camera: Camera,
    [x0, y0, x1, y1]: readonly [number, number, number, number],
    ndcX: number,
    ndcY: number,
    view: ViewportPx,
  ): number {
    const scale = flag.scale.y;
    const a = this.#a.copy(flag.position);
    a.x += x0 * scale;
    a.y += y0 * scale;
    a.project(camera);
    const b = this.#b.copy(flag.position);
    b.x += x1 * scale;
    b.y += y1 * scale;
    b.project(camera);
    if (a.z > 1 || b.z > 1) return Number.POSITIVE_INFINITY;
    return distancePx(a, b, ndcX, ndcY, view);
  }

  dispose(): void {
    this.#pole.dispose();
    this.#pennant.dispose();
    for (const made of this.#materials) made.dispose();
  }
}

/** How much bigger a sign is drawn from `distanceMm` away. */
export function farScale(distanceMm: number): number {
  return Math.max(1, distanceMm / FULL_SIZE_MM);
}

/** How far (px) the point (x, y) is from the segment a–b, all in NDC. */
export function distancePx(
  a: { readonly x: number; readonly y: number },
  b: { readonly x: number; readonly y: number },
  x: number,
  y: number,
  { widthPx, heightPx }: ViewportPx,
): number {
  const dx = ((b.x - a.x) * widthPx) / 2;
  const dy = ((b.y - a.y) * heightPx) / 2;
  const px = ((x - a.x) * widthPx) / 2;
  const py = ((y - a.y) * heightPx) / 2;
  const length2 = dx * dx + dy * dy;
  const along = length2 > 0 ? Math.max(0, Math.min(1, (px * dx + py * dy) / length2)) : 0;
  return Math.hypot(px - dx * along, py - dy * along);
}

/** A round pole, lit from one side. */
function pole(): BufferGeometry {
  const made = new CylinderGeometry(POLE_RADIUS_MM * 0.8, POLE_RADIUS_MM, POLE_MM, 10);
  made.translate(0, POLE_MM / 2, 0);
  const normals = made.getAttribute('normal');
  shade(made, (k) => 0.72 + 0.4 * (normals.getX(k) * 0.6 + normals.getZ(k) * 0.8));
  return made;
}

/** A pointed cloth out from the pole's top, in folds the wind made: light and dark across it. */
function pennant(): BufferGeometry {
  const { top, bottom, length } = PENNANT;
  const points: number[] = [];
  const lights: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= FOLDS.pieces; i++) {
    const t = i / FOLDS.pieces;
    const phase = t * FOLDS.waves * Math.PI * 2;
    const half = ((top - bottom) / 2) * (1 - t);
    const wave = Math.sin(phase) * FOLDS.deepMm * t;
    for (const side of [1, -1]) {
      points.push(length * t, (top + bottom) / 2 + side * half, wave);
      lights.push(0.86 + 0.2 * Math.cos(phase) * Math.min(1, t * 3) + 0.05 * side);
    }
    if (i > 0) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
  }
  const made = new BufferGeometry();
  made.setAttribute('position', new BufferAttribute(Float32Array.from(points), 3));
  made.setIndex(index);
  shade(made, (k) => lights[k] ?? 1);
  return made;
}

/** Grey vertex colours: how light each vertex is, on top of the material's colour. */
function shade(geometry: BufferGeometry, lightAt: (vertex: number) => number): void {
  const { count } = geometry.getAttribute('position');
  const colors = Float32Array.from({ length: count * 3 }, (_, k) => lightAt(Math.floor(k / 3)));
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
}

function material(color: Color): MeshBasicNodeMaterial {
  const made = new MeshBasicNodeMaterial();
  made.color = color;
  made.vertexColors = true;
  made.side = DoubleSide;
  made.transparent = true;
  made.depthTest = false;
  made.fog = false;
  return made;
}
