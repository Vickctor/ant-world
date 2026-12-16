/** Called with a place on the canvas (CSS px), or with nothing to hide what is there. */
export type AnchorListener = (xPx: number, yPx: number, visible: boolean) => void;

/**
 * Ties a piece of the interface to a thing in the 3D scene: the scene tells where the thing is
 * drawn on every frame, and the element moves there without a render of React's.
 */
export class ScreenAnchor {
  /** The thing it is tied to, or null. */
  id: number | null = null;
  #listener: AnchorListener | null = null;

  attach(listener: AnchorListener): () => void {
    this.#listener = listener;
    return () => {
      if (this.#listener === listener) this.#listener = null;
    };
  }

  place(xPx: number, yPx: number): void {
    this.#listener?.(xPx, yPx, true);
  }

  hide(): void {
    this.#listener?.(0, 0, false);
  }
}
