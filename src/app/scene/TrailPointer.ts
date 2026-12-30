import type { TrailController } from '@application/controllers/TrailController';
import type { DragTool } from './CameraInput';
import type { GameScene } from './GameScene';

export type TrailScene = Pick<GameScene, 'pickGround' | 'aimTrail'>;

/**
 * Drawing a pheromone trail on the scene (MS-06, ADR-0070): with the tool armed, a left drag
 * across the garden draws it instead of moving the camera.
 */
export class TrailPointer implements DragTool {
  readonly #trails: TrailController;
  readonly #scene: () => TrailScene | null;

  constructor(trails: TrailController, scene: () => TrailScene | null) {
    this.#trails = trails;
    this.#scene = scene;
  }

  begin(ndcX: number, ndcY: number): boolean {
    const scene = this.#scene();
    const point = this.#trails.armed ? scene?.pickGround(ndcX, ndcY, true) : null;
    if (!scene || !point || !this.#trails.begin(point[0] ?? 0, point[1] ?? 0)) return false;
    scene.aimTrail(this.#trails.draft);
    return true;
  }

  move(ndcX: number, ndcY: number): void {
    const scene = this.#scene();
    const point = scene?.pickGround(ndcX, ndcY, true);
    if (point) this.#trails.drag(point[0] ?? 0, point[1] ?? 0);
    scene?.aimTrail(this.#trails.draft);
  }

  end(ndcX: number, ndcY: number): void {
    this.move(ndcX, ndcY);
    this.#trails.finish();
    this.#scene()?.aimTrail(null);
  }

  cancel(): void {
    this.#trails.drop();
    this.#scene()?.aimTrail(null);
  }

  /** The cursor with the tool armed; null without. */
  hover(ndcX: number, ndcY: number): 'crosshair' | 'not-allowed' | null {
    if (!this.#trails.armed) return null;
    return this.#scene()?.pickGround(ndcX, ndcY, true) ? 'crosshair' : 'not-allowed';
  }
}
