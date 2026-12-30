import { ScreenAnchor } from './ScreenAnchor';

/** The signs over the nest's chambers (M8-22): where each is on the screen, by `ChamberInfo.id`. */
export class ChamberSigns {
  readonly #anchors = new Map<number, ScreenAnchor>();

  /** The place of chamber `id`'s sign, the same one every time. */
  of(id: number): ScreenAnchor {
    let anchor = this.#anchors.get(id);
    if (!anchor) {
      anchor = new ScreenAnchor();
      anchor.id = id;
      this.#anchors.set(id, anchor);
    }
    return anchor;
  }
}
