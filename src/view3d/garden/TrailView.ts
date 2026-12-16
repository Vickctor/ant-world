import type { TrailsInfo } from '@application/gardenInfo';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
} from '../gfx/three';
import type { HeightAt } from '../picking/GroundPicker';
import { dashes, lengthOf, type Span, trailRibbon } from './trailRibbon';

/** The smell's colour: none of the marks' or the squads'. */
const COLOR = new Color(0.45, 0.95, 0.88);
/** Half the width of the band and of its bright middle (mm). */
const BAND_MM = 7;
const CORE_MM = 2;
/** Lifted off the ground (mm), drawn after the grass, under the marks' rims. */
const LIFT_MM = 0.5;
const RENDER_ORDER = 8;
/** How much of the band and the middle shows on the faintest and on the strongest trail. */
const BAND_OPACITY = [0.12, 0.6] as const;
const CORE_OPACITY = [0.1, 0.75] as const;
/** The line begins this far from the entrance (mm): not in the hole. */
const HOLE_MM = 8;
/** A planned trail is a dashed line; what is laid of it already, a full one. */
const PLAN_OPACITY = 0.7;

interface Shown {
  readonly group: Group;
  readonly band: Mesh;
  readonly core: Mesh;
  /** What the meshes were built for. */
  built: string;
}

/**
 * The player's pheromone trails on the ground (MS-06, ADR-0070): a dashed line while only drawn,
 * filling in as the ants lay it, then a glowing band, the brighter the stronger it smells; and
 * the line under the pointer while one is being drawn.
 */
export class TrailView {
  readonly object = new Group();
  readonly #heightAt: HeightAt;
  readonly #trails = new Map<number, Shown>();
  readonly #draft: Shown;

  constructor(heightAt: HeightAt) {
    this.#heightAt = heightAt;
    this.object.name = 'Trails';
    this.#draft = this.#make();
    this.#draft.group.visible = false;
  }

  /** Follows the model's trails (a port answer). */
  sync(info: TrailsInfo | null): void {
    const trails = info?.trails ?? [];
    for (const [slot, shown] of this.#trails) {
      if (trails.some((trail) => trail.slot === slot)) continue;
      this.#drop(shown);
      this.#trails.delete(slot);
    }
    for (const { slot, points, strength, laid } of trails) {
      let shown = this.#trails.get(slot);
      if (!shown) {
        shown = this.#make();
        this.#trails.set(slot, shown);
      }
      const planned = strength === 0;
      this.#build(shown, points, planned ? laid : null);
      setOpacity(shown.band, planned ? 0 : between(BAND_OPACITY, strength));
      setOpacity(shown.core, planned ? PLAN_OPACITY : between(CORE_OPACITY, strength));
    }
  }

  /** The line being drawn; null when none is. */
  aim(points: readonly number[] | null): void {
    const { group, band, core } = this.#draft;
    group.visible = points !== null && points.length >= 4;
    if (!points || !group.visible) return;
    setOpacity(band, 0);
    setOpacity(core, PLAN_OPACITY);
    this.#build(this.#draft, points, 0);
  }

  dispose(): void {
    for (const shown of [...this.#trails.values(), this.#draft]) this.#drop(shown);
    this.#trails.clear();
  }

  /** `laid`: how much of a plan is laid (0 … 1); null: all of it, it smells. */
  #build(shown: Shown, points: readonly number[], laid: number | null): void {
    const key = `${laid === null ? 'all' : laid.toFixed(2)}:${points.join()}`;
    if (key === shown.built) return;
    shown.built = key;
    const spans = outOfHole(laid === null ? [[0, 1]] : dashes(points, laid), points);
    this.#lay(shown.core, points, CORE_MM, spans);
    this.#lay(shown.band, points, BAND_MM, laid === null ? spans : []);
  }

  #lay(mesh: Mesh, points: readonly number[], half: number, spans: readonly Span[]): void {
    const { positions, colors, index } = trailRibbon(points, half, spans, (x, z) => {
      return this.#heightAt(x, z) + LIFT_MM;
    });
    mesh.geometry.dispose();
    mesh.geometry = new BufferGeometry();
    mesh.geometry.setAttribute('position', new BufferAttribute(positions, 3));
    mesh.geometry.setAttribute('color', new BufferAttribute(colors, 4));
    mesh.geometry.setIndex(new BufferAttribute(index, 1));
  }

  #make(): Shown {
    const group = new Group();
    const [band, core] = [ribbonMesh(), ribbonMesh()];
    group.add(band, core);
    this.object.add(group);
    return { group, band, core, built: '' };
  }

  #drop({ group, band, core }: Shown): void {
    this.object.remove(group);
    for (const mesh of [band, core]) {
      mesh.geometry.dispose();
      (mesh.material as MeshBasicNodeMaterial).dispose();
    }
  }
}

/** `spans` without what lies in the entrance hole. */
function outOfHole(spans: readonly Span[], points: readonly number[]): Span[] {
  const from = HOLE_MM / Math.max(HOLE_MM, lengthOf(points));
  return spans.filter(([, to]) => to > from).map(([at, to]) => [Math.max(at, from), to]);
}

const between = ([low, high]: readonly [number, number], share: number) =>
  low + (high - low) * share;

function setOpacity(mesh: Mesh, opacity: number): void {
  (mesh.material as MeshBasicNodeMaterial).opacity = opacity;
  mesh.visible = opacity > 0;
}

function ribbonMesh(): Mesh {
  const material = new MeshBasicNodeMaterial();
  material.color = COLOR;
  material.vertexColors = true;
  material.transparent = true;
  material.depthWrite = false;
  // Through the grass, like the marks' rims: a trail has to be seen from above.
  material.depthTest = false;
  material.side = DoubleSide;
  material.fog = false;
  const mesh = new Mesh(new BufferGeometry(), material);
  mesh.renderOrder = RENDER_ORDER;
  mesh.frustumCulled = false;
  return mesh;
}
