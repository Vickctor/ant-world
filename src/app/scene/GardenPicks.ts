import type { ThingKind } from '@application/controllers/ThingController';
import type { UprightPicker } from '@view3d/picking/UprightPicker';
import type { SceneRoot } from '@view3d/scene/SceneRoot';
import type { ViewSwitcher } from '@view3d/scene/ViewSwitcher';
import type { FoodPins } from './FoodPins';
import type { GardenLayer } from './GardenLayer';
import type { PreyLayer } from './PreyLayer';

export interface GardenPickParts {
  readonly root: Pick<SceneRoot, 'camera' | 'viewportHeight'>;
  readonly switcher: Pick<ViewSwitcher, 'switching' | 'visible'>;
  readonly garden: Pick<GardenLayer, 'pickGround' | 'pickThing' | 'pickFlag'>;
  readonly stalks: Pick<UprightPicker, 'pick'>;
  readonly prey: Pick<PreyLayer, 'pick' | 'pickMark' | 'reach'> | null;
  readonly food: Pick<FoodPins, 'pick' | 'reach'>;
  /** Half the side of the forest round the nest (mm), where trails and depots may go. */
  readonly nearMm: number;
}

/**
 * What of the garden is under the pointer (apart from `GameScene` since M8-18); nothing in the
 * nest slice or while the view switches. The pins lie over everything: an insect's first
 * (ADR-0158), then a fruit's, which means the ground its food lies on (ADR-0162).
 */
export class GardenPicks {
  readonly #p: GardenPickParts;
  readonly #groundPoint = new Float32Array(2);

  constructor(parts: GardenPickParts) {
    this.#p = parts;
  }

  /** From how many times as far as the mouse the next picks hit (a finger's, M8-16). */
  set reach(times: number) {
    this.#p.food.reach = times;
    if (this.#p.prey) this.#p.prey.reach = times;
  }

  /** Whether a pin is at (ndcX, ndcY): what lies under it is not meant. */
  pinned(ndcX: number, ndcY: number): boolean {
    return this.#insectPin(ndcX, ndcY) || this.#fruit(ndcX, ndcY) !== null;
  }

  prey(ndcX: number, ndcY: number, aiming: boolean): number {
    const { prey, root } = this.#p;
    if (!prey || !this.#inSight || this.#fruit(ndcX, ndcY)) return -1;
    return prey.pick(root.camera, ndcX, ndcY, root.viewportHeight, aiming);
  }

  /** `bare`: the ground itself, whatever pin is over it. */
  ground(ndcX: number, ndcY: number, bare: boolean): Float32Array | null {
    if (!this.#inSight) return null;
    const fruit = bare ? null : this.#fruit(ndcX, ndcY);
    if (fruit) return fruit;
    const point = this.#groundPoint;
    return this.#p.garden.pickGround(this.#p.root.camera, ndcX, ndcY, point) ? point : null;
  }

  /** The bare ground within the 2 m forest round the nest; null farther out (M8-28). */
  nearGround(ndcX: number, ndcY: number): Float32Array | null {
    const point = this.ground(ndcX, ndcY, true);
    if (!point) return null;
    return Math.max(Math.abs(point[0] ?? 0), Math.abs(point[1] ?? 0)) <= this.#p.nearMm
      ? point
      : null;
  }

  /** `meant`: the player clicked, and does not only point. */
  thing(ndcX: number, ndcY: number, meant: boolean): ThingKind | null {
    if (!this.#inSight || this.pinned(ndcX, ndcY)) return null;
    const ground = this.ground(ndcX, ndcY, true);
    return this.#p.garden.pickThing(this.#p.root.camera, ndcX, ndcY, ground, meant);
  }

  plant(ndcX: number, ndcY: number): number {
    if (!this.#inSight || this.pinned(ndcX, ndcY)) return -1;
    const ground = this.ground(ndcX, ndcY, true);
    return this.#p.stalks.pick(this.#p.root.camera, ndcX, ndcY, ground);
  }

  flag(ndcX: number, ndcY: number): number | null {
    if (!this.#inSight || this.pinned(ndcX, ndcY)) return null;
    const { root, garden } = this.#p;
    const heightPx = root.viewportHeight;
    const view = { heightPx, widthPx: heightPx * root.camera.aspect };
    return garden.pickFlag(root.camera, ndcX, ndcY, view);
  }

  get #inSight(): boolean {
    return !this.#p.switcher.switching && this.#p.switcher.visible === 'garden';
  }

  #insectPin(ndcX: number, ndcY: number): boolean {
    return (this.#p.prey?.pickMark(ndcX, ndcY) ?? -1) >= 0;
  }

  /** The place of the fruit whose pin is there, with no insect's over it. */
  #fruit(ndcX: number, ndcY: number): Float32Array | null {
    return this.#insectPin(ndcX, ndcY) ? null : this.#p.food.pick(ndcX, ndcY);
  }
}
