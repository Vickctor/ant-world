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
import { footprints } from './footprints';
import { dashes, lengthOf, type Ribbon, type Span, trailRibbon } from './trailRibbon';

/** The smell's colour: none of the marks' or the squads'. */
const COLOR = new Color(0.72, 0.9, 0.84);
/** The same to an ant beside it: a little darker, or they would glow in the shade. */
const WET = new Color(0.6, 0.78, 0.71);
/** Half the width of a planned trail's soft dots (mm). */
const PLAN_MM = 1.2;
/** Lifted off the ground (mm), drawn after the grass, under the marks' rims. */
const LIFT_MM = 0.5;
const RENDER_ORDER = 8;
/** How much the footprints show on the faintest and on the strongest trail. */
const STEP_OPACITY = [0.25, 0.55] as const;
/** The line begins this far from the entrance (mm): not in the hole. */
const HOLE_MM = 8;
/** A planned trail is a row of soft dots; what is laid of it already, faint footprints. */
const PLAN_OPACITY = 0.35;

interface Shown {
  readonly group: Group;
  /** The ants' footprints where the trail is laid. */
  readonly steps: Mesh;
  /** The dots where it is only planned. */
  readonly plan: Mesh;
  /** What the meshes were built for. */
  built: string;
}

/**
 * The player's pheromone trails on the ground (MS-06, ADR-0070): a row of soft dots while only
 * drawn, turning into faint ant footprints as the ants lay it, the clearer the stronger it smells; and
 * the line under the pointer while one is being drawn.
 */
export class TrailView {
  readonly object = new Group();
  readonly #heightAt: HeightAt;
  readonly #trails = new Map<number, Shown>();
  readonly #draft: Shown;
  #atFeet = false;

  constructor(heightAt: HeightAt) {
    this.#heightAt = heightAt;
    this.object.name = 'Trails';
    this.#draft = this.#make();
    this.#draft.group.visible = false;
  }

  /**
   * Seen by an ant on the ground (M9-05) stones and stalks hide the prints;
   * from above they show through everything.
   */
  set atFeet(atFeet: boolean) {
    if (this.#atFeet === atFeet) return;
    this.#atFeet = atFeet;
    for (const { steps, plan } of [...this.#trails.values(), this.#draft]) {
      for (const mesh of [steps, plan]) this.#seen(mesh);
    }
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
      setOpacity(shown.steps, between(STEP_OPACITY, strength));
      setOpacity(shown.plan, planned ? PLAN_OPACITY : 0);
    }
  }

  /** The line being drawn, or laid by the player's ant (`laid` 1, M9-05); null when none is. */
  aim(points: readonly number[] | null, laid = 0): void {
    const { group, steps, plan } = this.#draft;
    group.visible = points !== null && points.length >= 4;
    if (!points || !group.visible) return;
    setOpacity(steps, laid > 0 ? STEP_OPACITY[1] : 0);
    setOpacity(plan, laid < 1 ? PLAN_OPACITY : 0);
    this.#build(this.#draft, points, laid);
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
    const done = laid ?? 1;
    const ground = (x: number, z: number) => this.#heightAt(x, z) + LIFT_MM;
    const walked = outOfHole(done > 0 ? [[0, done]] : [], points);
    const ahead = laid === null ? [] : dashes(points, laid).filter(([from]) => from >= laid);
    setGeometry(shown.steps, footprints(points, walked, ground));
    setGeometry(shown.plan, trailRibbon(points, PLAN_MM, outOfHole(ahead, points), ground));
  }
  #make(): Shown {
    const group = new Group();
    const [steps, plan] = [ribbonMesh(), ribbonMesh()];
    this.#seen(steps);
    this.#seen(plan);
    group.add(steps, plan);
    this.object.add(group);
    return { group, steps, plan, built: '' };
  }

  #seen({ material }: Mesh): void {
    const seen = material as MeshBasicNodeMaterial;
    seen.depthTest = this.#atFeet;
    seen.color = this.#atFeet ? WET : COLOR;
    seen.needsUpdate = true;
  }

  #drop({ group, steps, plan }: Shown): void {
    this.object.remove(group);
    for (const mesh of [steps, plan]) {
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

function setGeometry(mesh: Mesh, { positions, colors, index }: Ribbon): void {
  mesh.geometry.dispose();
  mesh.geometry = new BufferGeometry();
  mesh.geometry.setAttribute('position', new BufferAttribute(positions, 3));
  mesh.geometry.setAttribute('color', new BufferAttribute(colors, 4));
  mesh.geometry.setIndex(new BufferAttribute(index, 1));
}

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
  material.side = DoubleSide;
  material.fog = false;
  const mesh = new Mesh(new BufferGeometry(), material);
  mesh.renderOrder = RENDER_ORDER;
  mesh.frustumCulled = false;
  return mesh;
}
