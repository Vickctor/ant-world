import type { GuardController } from '@application/controllers/GuardController';
import type { GameScene } from './GameScene';

/** What the scene tells about a point of it, and the ring it shows. */
export type PostScene = Pick<GameScene, 'pickGround' | 'aimMark'>;

/**
 * Marking a guard post on the scene (MS-10, ADR-0071): with the tool armed, its ring follows the
 * pointer over the garden, and a click puts the post there.
 */
export class PostPointer {
  readonly #guards: GuardController;

  constructor(guards: GuardController) {
    this.#guards = guards;
  }

  /** Handles the click at (ndcX, ndcY); false when the tool is not armed. */
  tap(scene: PostScene, ndcX: number, ndcY: number): boolean {
    if (!this.#guards.armed) return false;
    const point = scene.pickGround(ndcX, ndcY);
    if (point) this.#guards.place(point[0] ?? 0, point[1] ?? 0);
    return true;
  }

  hover(scene: PostScene, ndcX: number, ndcY: number): 'crosshair' | 'not-allowed' | null {
    if (!this.#guards.armed) return null;
    scene.aimMark('post', ndcX, ndcY, this.#guards.radiusMm);
    return scene.pickGround(ndcX, ndcY) ? 'crosshair' : 'not-allowed';
  }
}
