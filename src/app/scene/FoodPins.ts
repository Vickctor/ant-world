import type { FoodInfo, FoodItemInfo } from '@application/SimulationPort';
import type { FoodKind } from '@domain/world/FoodItem';
import type { AssetLoader } from '@view3d/assets/AssetLoader';
import { FOOD_MODELS, leftSize } from '@view3d/garden/FoodView';
import { PinMarks } from '@view3d/garden/PinMarks';
import { fruitMarkShape } from '@view3d/garden/pinShapes';
import { type PerspectiveCamera, Vector3 } from '@view3d/gfx/three';

/** What grows on a plant and is worth fetching: fruit, nuts, seeds. */
const PINNED_KINDS: ReadonlySet<FoodKind> = new Set([
  'strawberry',
  'raspberry',
  'blackberry',
  'bilberry',
  'sloe',
  'wildApple',
  'wildPear',
  'acorn',
  'hazelnut',
  'seeds',
  'apple',
]);
/** The most pins at once; the forest's known fruit stays well under it. */
const MAX_PINS = 256;

/** Whether the ants would still fetch it: a rotting fruit's juice is good, spoiled food is not. */
function worthPinning(item: FoodItemInfo): boolean {
  return PINNED_KINDS.has(item.kind) && !item.spoiled && item.left > 0;
}

/**
 * The pins over the plants' food the colony has seen (M8-18, ADR-0162), as over the insects: seen
 * from afar, gone close up, and a click on one means the food under it.
 */
export class FoodPins {
  /** A finger hits from this many times as far as the mouse (M8-16). */
  reach = 1;
  readonly #loader: Pick<AssetLoader, 'get'>;
  readonly #heightAt: (x: number, z: number) => number;
  readonly #marks = new PinMarks(MAX_PINS, [fruitMarkShape()]);
  /** The tops of the pinned pieces: x, y, z (mm). */
  readonly #tops = new Float32Array(MAX_PINS * 3);
  #count = 0;
  readonly #at = new Vector3();
  readonly #picked = new Float32Array(2);

  constructor(loader: Pick<AssetLoader, 'get'>, heightAt: (x: number, z: number) => number) {
    this.#loader = loader;
    this.#heightAt = heightAt;
  }

  get object() {
    return this.#marks.object;
  }

  /** The food the colony knows of, a few times a second. */
  sync(food: FoodInfo | null): void {
    this.#count = 0;
    for (const item of food?.items ?? []) {
      if (this.#count >= MAX_PINS) break;
      if (!worthPinning(item)) continue;
      const tall = this.#loader.get(FOOD_MODELS[item.kind]).data.size[1];
      const top = this.#heightAt(item.x, item.z) + tall * leftSize(item);
      this.#tops.set([item.x, top, item.z], this.#count++ * 3);
    }
  }

  /** Per frame, once the camera stands; no pins without one. */
  place(camera: PerspectiveCamera | null, heightPx: number): void {
    camera?.updateMatrixWorld();
    this.#marks.begin(camera, heightPx);
    for (let n = 0; camera && n < this.#count; n++) {
      this.#marks.add(n, this.#at.fromArray(this.#tops, n * 3));
    }
    this.#marks.end();
  }

  /** Where the food lies whose pin is at (ndcX, ndcY), as [x, z] mm in a reused array; or null. */
  pick(ndcX: number, ndcY: number): Float32Array | null {
    const n = this.#marks.pick(ndcX, ndcY, this.reach);
    if (n < 0 || n >= this.#count) return null;
    this.#picked[0] = this.#tops[n * 3] ?? 0;
    this.#picked[1] = this.#tops[n * 3 + 2] ?? 0;
    return this.#picked;
  }

  dispose(): void {
    this.#marks.dispose();
  }
}
