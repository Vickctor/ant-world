import type { WebGPURenderer } from 'three/webgpu';

/**
 * Lets the same animation frame be drawn once more, in full (measuring only, MR-01). three.js
 * draws a post pipeline's scene and the shadow map once per frame id, and moves the id on only
 * in its own animation loop; without this a repeated drawing would only copy the finished picture.
 */
export function nextDrawing(renderer: WebGPURenderer): void {
  const { _nodes: nodes } = renderer as unknown as {
    readonly _nodes: { readonly nodeFrame: { update(): void } };
  };
  nodes.nodeFrame.update();
}
