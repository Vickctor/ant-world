import type { Camera, Scene, WebGPURenderer } from 'three/webgpu';

/**
 * Every frame is drawn through a post pipeline, so post effects (tilt-shift, bloom) can come
 * later as another implementation, without touching the hosts or the views.
 */
export interface PostPipeline {
  render(renderer: WebGPURenderer, scene: Scene, camera: Camera): void;
  dispose(): void;
}

/** No post effects: tone mapping happens in the renderer's output pass. */
export class NullPostPipeline implements PostPipeline {
  render(renderer: WebGPURenderer, scene: Scene, camera: Camera): void {
    renderer.render(scene, camera);
  }

  dispose(): void {}
}
