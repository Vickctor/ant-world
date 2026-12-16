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
/** A click this near the flag on the screen means it (px). */
const REACH_PX = 14;
/** The selected squad's flag is this much bigger. */
const SELECTED_SCALE = 1.3;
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
  readonly #pole = new CylinderGeometry(POLE_RADIUS_MM, POLE_RADIUS_MM, POLE_MM, 6);
  readonly #pennant = pennant();
  readonly #materials: readonly MeshBasicNodeMaterial[];
  readonly #a = new Vector3();
  readonly #b = new Vector3();

  /** `colors`: a flag for each slot, from 1. */
  constructor(heightAt: HeightAt, colors: readonly Color[]) {
    this.#heightAt = heightAt;
    this.object.name = 'SquadFlags';
    this.#pole.translate(0, POLE_MM / 2, 0);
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
      flag.scale.setScalar(squad.slot === selected ? SELECTED_SCALE : 1);
    });
  }

  /** The slot of the flag drawn at (ndcX, ndcY), or null. */
  pick(camera: Camera, ndcX: number, ndcY: number, view: ViewportPx): number | null {
    let best: number | null = null;
    let nearest = REACH_PX;
    this.#flags.forEach((flag, k) => {
      if (!flag.visible) return;
      const foot = this.#a.copy(flag.position).project(camera);
      const top = this.#b.copy(flag.position);
      top.y += POLE_MM * flag.scale.y;
      top.project(camera);
      if (foot.z > 1 || top.z > 1) return;
      const away = distancePx(foot, top, ndcX, ndcY, view);
      if (away > nearest) return;
      nearest = away;
      best = k + 1;
    });
    return best;
  }

  dispose(): void {
    this.#pole.dispose();
    this.#pennant.dispose();
    for (const made of this.#materials) made.dispose();
  }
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

/** A triangle out from the pole's top. */
function pennant(): BufferGeometry {
  const made = new BufferGeometry();
  const { top, bottom, length } = PENNANT;
  const corners = new Float32Array([0, top, 0, 0, bottom, 0, length, (top + bottom) / 2, 0]);
  made.setAttribute('position', new BufferAttribute(corners, 3));
  return made;
}

function material(color: Color): MeshBasicNodeMaterial {
  const made = new MeshBasicNodeMaterial();
  made.color = color;
  made.side = DoubleSide;
  made.transparent = true;
  made.depthTest = false;
  made.fog = false;
  return made;
}
