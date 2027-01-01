import type { GameScene } from './GameScene';

/** What the scene tells about a point of it, and the ring it shows. */
export type PostScene = Pick<GameScene, 'pickGround' | 'aimMark'>;

/** A tool that puts something where the next click falls. */
export interface PlacingTool {
  readonly armed: boolean;
  readonly radiusMm: number;
  place(x: number, z: number): void;
}

/**
 * Marking a guard post (MS-10, ADR-0071) or a depot (M8-03) on the scene: with the tool armed,
 * its ring follows the pointer over the garden, and a click puts the thing there.
 */
export class PostPointer {
  readonly #tool: PlacingTool;
  readonly #near: boolean;

  /** `near`: the thing may only stand in the 2 m forest round the nest. */
  constructor(tool: PlacingTool, near = false) {
    this.#tool = tool;
    this.#near = near;
  }

  /** Handles the click at (ndcX, ndcY); false when the tool is not armed. */
  tap(scene: PostScene, ndcX: number, ndcY: number): boolean {
    if (!this.#tool.armed) return false;
    const point = scene.pickGround(ndcX, ndcY, this.#near);
    if (point) this.#tool.place(point[0] ?? 0, point[1] ?? 0);
    return true;
  }

  hover(scene: PostScene, ndcX: number, ndcY: number): 'crosshair' | 'not-allowed' | null {
    if (!this.#tool.armed) return null;
    scene.aimMark('post', ndcX, ndcY, this.#tool.radiusMm);
    return scene.pickGround(ndcX, ndcY, this.#near) ? 'crosshair' : 'not-allowed';
  }
}
