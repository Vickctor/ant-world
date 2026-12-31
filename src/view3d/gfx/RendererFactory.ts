import { ACESFilmicToneMapping, NeutralToneMapping, WebGPURenderer } from 'three/webgpu';
import { FILM } from './filmLook';

/** The graphics API actually in use: WebGPU, or the WebGL 2 fallback of the same renderer. */
export type RenderBackend = 'webgpu' | 'webgl2';

export interface RendererOptions {
  /** `webgl2` forces the fallback; `webgpu` still falls back if the browser lacks WebGPU. */
  readonly backend: RenderBackend;
  /** Render into this canvas; without it the renderer creates its own (`domElement`). */
  readonly canvas?: HTMLCanvasElement;
  readonly antialias: boolean;
  /** GPU timestamps for the measurement panel. They cost a little, so only debug runs ask. */
  readonly trackTimestamp: boolean;
}

/**
 * Creates and configures the renderer (ADR-0007): `WebGPURenderer` with TSL materials and an
 * automatic WebGL 2 fallback. Every host (plain or React Three Fiber) goes through here, so
 * both render with identical settings.
 */
export class RendererFactory {
  async create(options: RendererOptions): Promise<WebGPURenderer> {
    const renderer = new WebGPURenderer({
      ...(options.canvas ? { canvas: options.canvas } : {}),
      antialias: options.antialias,
      forceWebGL: options.backend === 'webgl2',
      trackTimestamp: options.trackTimestamp,
      powerPreference: 'high-performance',
    });
    await renderer.init();
    this.configure(renderer);
    return renderer;
  }

  /** The settings every host must keep, also after a framework applied its own defaults. */
  configure(renderer: WebGPURenderer): void {
    renderer.toneMapping = FILM ? ACESFilmicToneMapping : NeutralToneMapping;
    renderer.shadowMap.enabled = true;
  }

  static backendOf(renderer: WebGPURenderer): RenderBackend {
    const backend = renderer.backend as { readonly isWebGPUBackend?: boolean };
    return backend.isWebGPUBackend === true ? 'webgpu' : 'webgl2';
  }
}
