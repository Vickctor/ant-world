import type { PlantController } from '@application/controllers/PlantController';
import type { GameScene } from './GameScene';

/** The garden's plants under the pointer (M4-02b): a click opens one's card. */
export class PlantPointer {
  readonly #plants: PlantController | null;

  constructor(plants: PlantController | null) {
    this.#plants = plants;
  }

  /** Opens the card of the plant under the pointer, if `free` (nothing else was hit there). */
  open(scene: GameScene, ndcX: number, ndcY: number, free: boolean): void {
    const point = free && this.#plants ? scene.pickGround(ndcX, ndcY) : null;
    if (point) this.#plants?.openAt(point[0] ?? 0, point[1] ?? 0);
    else this.#plants?.close();
  }

  /** Whether a plant is under the pointer. */
  over(scene: GameScene, ndcX: number, ndcY: number): boolean {
    const point = this.#plants ? scene.pickGround(ndcX, ndcY) : null;
    return point !== null && (this.#plants?.at(point[0] ?? 0, point[1] ?? 0) ?? -1) >= 0;
  }
}
