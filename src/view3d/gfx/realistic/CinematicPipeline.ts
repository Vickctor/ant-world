import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { float, mrt, normalView, output, pass, screenUV, uniform, vec4 } from 'three/tsl';
import {
  type Camera,
  type Node,
  type PerspectiveCamera,
  RenderPipeline,
  type Scene,
  type WebGPURenderer,
} from 'three/webgpu';
import type { PostPipeline } from '../PostPipeline';

export interface CinematicOptions {
  /** Contact shadows in the crevices; 0 leaves them out, else the share of the resolution. */
  readonly occlusion: number;
  /** The lens's blur in front of and behind the focus. */
  readonly depthOfField: boolean;
  readonly bloom: boolean;
  /** Samples per pixel for smooth edges. */
  readonly samples: number;
}

/** How far crevices darken each other (mm). */
const OCCLUSION_RADIUS_MM = 3.2;
const MIN_LIGHT = 0.12;

/**
 * The film look of the realistic sample: contact shadows, a macro lens's shallow focus, a
 * little glare and a darker frame. The scene is drawn once; the effects read its depth.
 */
export class CinematicPipeline implements PostPipeline {
  /** Distance of the sharp plane from the camera (mm). */
  readonly focus = uniform(100);
  /** Beyond this far from the sharp plane (mm) everything is blurred. */
  readonly range = uniform(60);
  readonly blur = uniform(2);
  readonly #pipeline: RenderPipeline;
  readonly #scenePass: ReturnType<typeof pass>;

  constructor(
    renderer: WebGPURenderer,
    scene: Scene,
    camera: PerspectiveCamera,
    options: CinematicOptions,
  ) {
    const scenePass = pass(scene, camera, { samples: options.samples });
    if (options.occlusion > 0) scenePass.setMRT(mrt({ output, normal: normalView }));
    this.#scenePass = scenePass;
    let picture = scenePass.getTextureNode('output') as unknown as Node<'vec4'>;
    if (options.occlusion > 0) {
      const occlusion = ao(
        scenePass.getTextureNode('depth') as unknown as Node<'float'>,
        scenePass.getTextureNode('normal') as unknown as Node<'vec3'>,
        camera,
      );
      occlusion.resolutionScale = options.occlusion;
      occlusion.radius.value = OCCLUSION_RADIUS_MM;
      occlusion.thickness.value = OCCLUSION_RADIUS_MM * 2;
      occlusion.samples.value = 12;
      const light = occlusion.getTextureNode().sample(screenUV).r.max(MIN_LIGHT);
      picture = vec4(picture.rgb.mul(light), picture.a) as Node<'vec4'>;
    }
    if (options.depthOfField) {
      picture = dof(
        picture,
        scenePass.getViewZNode(),
        this.focus,
        this.range,
        this.blur,
      ) as unknown as Node<'vec4'>;
    }
    if (options.bloom) {
      picture = picture.add(bloom(picture, 0.16, 0.5, 1)) as Node<'vec4'>;
    }
    const corner = screenUV.sub(0.5).length();
    const frame = float(1).sub(corner.mul(corner).mul(0.62));
    this.#pipeline = new RenderPipeline(renderer);
    this.#pipeline.outputNode = vec4(picture.rgb.mul(frame), 1);
  }

  render(_renderer: WebGPURenderer, _scene: Scene, _camera: Camera): void {
    this.#pipeline.render();
  }

  dispose(): void {
    this.#pipeline.dispose();
    this.#scenePass.dispose();
  }
}
