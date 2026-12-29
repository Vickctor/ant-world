import type { DigController } from '@application/controllers/DigController';
import type { DragTool } from './CameraInput';
import type { GameScene } from './GameScene';

/** What the scene tells about a point of the slice, and the outline it shows. */
export type DigScene = Pick<GameScene, 'pickVoxel' | 'aimDig'>;

/**
 * The chamber tool (M3-02): armed, the chamber's outline follows the pointer over the slice's
 * cut face, and letting go of a press marks it there.
 */
export class DigPointer implements DragTool {
  readonly #dig: DigController;
  readonly #scene: () => DigScene | null;

  constructor(dig: DigController, scene: () => DigScene | null) {
    this.#dig = dig;
    this.#scene = scene;
  }

  begin(ndcX: number, ndcY: number): boolean {
    const scene = this.#scene();
    const voxel = scene?.pickVoxel(ndcX, ndcY);
    if (!scene || !voxel || !this.#dig.begin(voxel[0] ?? 0, voxel[1] ?? 0)) return false;
    scene.aimDig(this.#dig.draft);
    return true;
  }

  move(ndcX: number, ndcY: number): void {
    const scene = this.#scene();
    const voxel = scene?.pickVoxel(ndcX, ndcY);
    if (!scene || !voxel) return;
    this.#dig.drag(voxel[0] ?? 0, voxel[1] ?? 0);
    scene.aimDig(this.#dig.draft);
  }

  end(ndcX: number, ndcY: number): void {
    this.move(ndcX, ndcY);
    this.#dig.finish();
    this.#scene()?.aimDig(null);
  }

  cancel(): void {
    this.#dig.drop();
    this.#scene()?.aimDig(null);
  }

  /** The outline under the pointer and the cursor; null when the tool is not armed. */
  hover(ndcX: number, ndcY: number): 'crosshair' | 'not-allowed' | null {
    const scene = this.#scene();
    if (!scene || !this.#dig.armed) return null;
    const voxel = scene.pickVoxel(ndcX, ndcY);
    scene.aimDig(voxel ? this.#dig.aimAt(voxel[0] ?? 0, voxel[1] ?? 0) : null);
    return voxel ? 'crosshair' : 'not-allowed';
  }
}
