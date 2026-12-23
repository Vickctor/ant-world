import type { RenderBackend } from '@view3d/gfx/RendererFactory';

export const VIEWER_CAMERAS = ['close', 'game'] as const;
/** `close`: the props fill the view; `game`: as far as the garden's close camera (real size). */
export type ViewerCamera = (typeof VIEWER_CAMERAS)[number];

/** `/?viewer=props&backend=webgl2&cam=game&ground=blue` */
export interface ViewerOptions {
  /** A group of assets (a recipe, e.g. `props`) or one asset (e.g. `pebble`). */
  readonly target: string;
  readonly backend: RenderBackend;
  readonly camera: ViewerCamera;
  /** A plain blue ground without the grid: to cut the model out of the picture (MR-07). */
  readonly blueGround: boolean;
}

/** Reads `?viewer=…`; null when the page is not the viewer. */
export function parseViewerOptions(search: string): ViewerOptions | null {
  const params = new URLSearchParams(search);
  const target = params.get('viewer');
  if (target === null) {
    return null;
  }
  const camera = params.get('cam');
  return {
    target: target || 'props',
    backend: params.get('backend') === 'webgl2' ? 'webgl2' : 'webgpu',
    camera: VIEWER_CAMERAS.find((c) => c === camera) ?? 'close',
    blueGround: params.get('ground') === 'blue',
  };
}
