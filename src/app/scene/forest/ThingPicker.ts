import type { ThingKind } from '@application/controllers/ThingController';
import type { Camera } from '@view3d/gfx/three';
import { UprightPicker } from '@view3d/picking/UprightPicker';
import { UPRIGHT_FLOATS } from '@view3d/picking/uprightPick';
import { isUp, type UndergrowthState } from '@view3d/scene/undergrowthYear';
import type { ForestLife } from './life/ForestLife';
import type { ThingSpots } from './thingSpots';

const RADIUS = 2;

type PickedLife = Pick<ForestLife, 'cylinders' | 'kindAt' | 'startleAt'>;

/**
 * The forest thing under the pointer (M5-02e): the still things as they stand in this season, and
 * the small animals where they are now (M7-04).
 */
export class ThingPicker {
  readonly #spots: ThingSpots;
  readonly #life: PickedLife;
  /** The things', then the animals'. */
  readonly #cylinders: Float64Array;
  readonly #picker: UprightPicker;

  constructor(spots: ThingSpots, life: PickedLife) {
    this.#spots = spots;
    this.#life = life;
    this.#cylinders = new Float64Array(spots.cylinders.length + life.cylinders.length);
    this.#cylinders.set(spots.cylinders);
    this.#picker = new UprightPicker(this.#cylinders);
  }

  /** What is not above the ground in this season is not found either: it gets no width. */
  setUndergrowth(state: UndergrowthState): void {
    for (const { at, kind, own } of this.#spots.sprouts) {
      const o = at * UPRIGHT_FLOATS + RADIUS;
      const radius = this.#spots.cylinders[o] ?? 0;
      this.#cylinders[o] = isUp(kind, own, state) ? radius : 0;
    }
  }

  /**
   * The thing under (ndcX, ndcY), or null; `ground`: the ground point there, if any; `meant`: the
   * player clicked on it, and an animal minds that (MV-03).
   */
  pick(
    camera: Camera,
    ndcX: number,
    ndcY: number,
    ground: ArrayLike<number> | null,
    meant = false,
  ): ThingKind | null {
    const { cylinders, kinds } = this.#spots;
    this.#cylinders.set(this.#life.cylinders, cylinders.length);
    const at = this.#picker.pick(camera, ndcX, ndcY, ground);
    const kind = kinds[at] ?? this.#life.kindAt(at - kinds.length);
    if (meant) this.#life.startleAt(at - kinds.length);
    return kind;
  }
}
