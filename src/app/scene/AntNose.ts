import type { SmellInfo } from '@application/playerInfo';
import type { SceneRoot } from '@view3d/scene/SceneRoot';
import { type SmellFrame, SmellView } from '@view3d/scene/SmellView';

/** The smells are asked for this often while she sniffs (s). */
const ASK_S = 0.2;

/** The nose of the ant the player is in (M9-04): asks what she smells, and shows it. */
export class AntNose {
  readonly #root: SceneRoot;
  readonly #frame: SmellFrame;
  /** Made when she first sniffs. */
  #view: SmellView | null = null;
  #sinceS = ASK_S;

  constructor(root: SceneRoot, frame: SmellFrame) {
    this.#root = root;
    this.#frame = frame;
  }

  /** Each frame of a ride. */
  update(dt: number, sniffing: boolean, inNest: boolean, smells: () => readonly SmellInfo[]): void {
    if (sniffing && !this.#view) {
      this.#view = new SmellView();
      this.#root.add(this.#view.object);
    }
    this.#sinceS = sniffing ? this.#sinceS + dt : ASK_S;
    if (sniffing && this.#sinceS >= ASK_S) {
      this.#sinceS = 0;
      this.#view?.show(smells(), this.#frame);
    }
    this.#view?.update(dt, sniffing, inNest);
  }

  /** The ride is over. */
  close(): void {
    this.#sinceS = ASK_S;
    if (this.#view) this.#view.object.visible = false;
  }

  dispose(): void {
    this.#view?.dispose();
  }
}
