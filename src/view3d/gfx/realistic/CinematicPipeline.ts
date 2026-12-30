import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import {
  cross,
  dFdx,
  dFdy,
  float,
  mix,
  mrt,
  normalView,
  output,
  pass,
  positionView,
  positionViewDirection,
  screenUV,
  sign,
  smoothstep,
  uniform,
  vec3,
  vec4,
} from 'three/tsl';
import {
  BlendMode,
  type Camera,
  type Node,
  NormalBlending,
  type PerspectiveCamera,
  RenderPipeline,
  type Scene,
  type WebGPURenderer,
} from 'three/webgpu';
import { FILM } from '../filmLook';
import { nextDrawing } from '../nextDrawing';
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

/** How far crevices darken each other (mm): this share of the camera's distance, within limits. */
const OCCLUSION_PER_DISTANCE = 0.008;
const OCCLUSION_MIN_MM = 2.4;
const OCCLUSION_MAX_MM = 8;
/** Between these distances (mm) the crevices' shadows fade out: farther they are too small to see. */
const OCCLUSION_FADE_MM = [900, 1_400] as const;
/** Three directions, three steps each: more is not seen in the finished picture (ADR-0120). */
const OCCLUSION_SAMPLES = 9;
/** Crevices are never darker than this, so the black ants stay readable in them. */
const MIN_LIGHT = FILM ? 0.28 : 0.35;
const VIGNETTE = 0.62;
/** The sharp layer's depth (mm): its thinnest, and its growth with the distance. */
const SHARP_MM = 6;
const SHARP_PER_DISTANCE = 0.62;

/**
 * At an ant's eye (M9-01): sharp from a step ahead on, her own antennae and the ground under her
 * soft, and the far things a little soft too, by at most this share.
 */
const EYE = { focusMm: 7, rangeMm: 8, farFullMm: 900, farSoft: 0.32, occlusionMm: 0.8 } as const;
/** No limit to how far out of focus the far things are. */
const FREE = 1e9;

/**
 * The film look (ADR-0112): contact shadows, a macro lens's shallow focus, a little glare and
 * a darker frame. The scene is drawn once; the effects read its depth. What the view does not
 * need is left out, not just turned to zero: no blur unless asked, no contact shadows from afar.
 */
export class CinematicPipeline implements PostPipeline {
  readonly #focus = uniform(100);
  readonly #range = uniform(60);
  readonly #blur = uniform(0);
  /** How fast things behind the focus get soft, against those before it, and at most (mm). */
  readonly #farPace = uniform(1);
  readonly #farMost = uniform(FREE);
  readonly #occlusion = uniform(1);
  readonly #radius: { value: number } | null;
  readonly #scenePass: ReturnType<typeof pass>;
  /** From afar, nearer with contact shadows, and close with the blur too. */
  readonly #far: RenderPipeline;
  readonly #near: RenderPipeline;
  readonly #close: RenderPipeline;
  /** The effects' own targets and materials, which their pipelines leave behind. */
  readonly #effects: { dispose(): void }[] = [];
  #current: RenderPipeline;

  constructor(
    renderer: WebGPURenderer,
    scene: Scene,
    camera: PerspectiveCamera,
    options: CinematicOptions,
  ) {
    const scenePass = pass(scene, camera, { samples: options.samples });
    if (options.occlusion > 0) {
      // Blended: rain and water leave the slopes behind them, or they would look like crevices.
      const slopes = mrt({ output, normal: vec4(FILM ? drawnFace() : normalView, output.a) });
      scenePass.setMRT(slopes.setBlendMode('normal', new BlendMode(NormalBlending)));
    }
    this.#scenePass = scenePass;
    const plain = scenePass.getTextureNode('output') as unknown as Node<'vec4'>;
    const finish = (picture: Node<'vec4'>) =>
      finished(renderer, picture, options.bloom ? this.#owned(bloom(picture, 0.16, 0.5, 1)) : null);
    this.#far = finish(plain);
    let shaded = plain;
    if (options.occlusion > 0) {
      const occlusion = this.#owned(
        ao(
          scenePass.getTextureNode('depth') as unknown as Node<'float'>,
          scenePass.getTextureNode('normal') as unknown as Node<'vec3'>,
          camera,
        ),
      );
      occlusion.resolutionScale = options.occlusion;
      occlusion.samples.value = OCCLUSION_SAMPLES;
      const light = occlusion.getTextureNode().sample(screenUV).r.max(MIN_LIGHT);
      shaded = vec4(plain.rgb.mul(mix(float(1), light, this.#occlusion)), plain.a) as Node<'vec4'>;
      this.#radius = occlusion.radius;
      occlusion.thickness.value = OCCLUSION_MAX_MM;
    } else {
      this.#radius = null;
    }
    this.#near = options.occlusion > 0 ? finish(shaded) : this.#far;
    this.#close = options.depthOfField
      ? finish(
          this.#owned(
            dof(
              shaded,
              this.#lensZ(scenePass.getViewZNode() as unknown as Node<'float'>),
              this.#focus,
              this.#range,
              this.#blur,
            ),
          ) as unknown as Node<'vec4'>,
        )
      : this.#near;
    this.#current = this.#near;
  }

  #owned<T extends { dispose(): void }>(effect: T): T {
    this.#effects.push(effect);
    return effect;
  }

  /** The depth as the lens takes it: behind the focus drawn together (`EYE`). */
  #lensZ(viewZ: Node<'float'>): Node<'float'> {
    const beyond = viewZ.negate().sub(this.#focus);
    const drawn = beyond.max(0).mul(this.#farPace).min(this.#farMost);
    return this.#focus.add(beyond.min(0)).add(drawn).negate() as Node<'float'>;
  }

  /** The camera is at an ant's eye; `blur` is the lens's. */
  lookFromEye(blur: number): void {
    this.look(EYE.focusMm, blur);
    this.#range.value = EYE.rangeMm;
    this.#farMost.value = EYE.rangeMm * EYE.farSoft;
    this.#farPace.value = this.#farMost.value / EYE.farFullMm;
    if (this.#radius) this.#radius.value = EYE.occlusionMm;
  }

  /** The camera looks at something `distanceMm` away; `blur` is the lens's, 0: all sharp. */
  look(distanceMm: number, blur: number): void {
    this.#focus.value = distanceMm;
    this.#range.value = SHARP_MM + distanceMm * SHARP_PER_DISTANCE;
    this.#blur.value = blur;
    this.#farPace.value = 1;
    this.#farMost.value = FREE;
    const [from, to] = OCCLUSION_FADE_MM;
    const seen = Math.min(1, Math.max(0, (to - distanceMm) / (to - from)));
    this.#occlusion.value = seen;
    if (this.#radius) {
      const radius = distanceMm * OCCLUSION_PER_DISTANCE;
      this.#radius.value = Math.min(OCCLUSION_MAX_MM, Math.max(OCCLUSION_MIN_MM, radius));
    }
    if (blur > 0) this.#current = this.#close;
    else this.#current = seen > 0 ? this.#near : this.#far;
  }

  render(_renderer: WebGPURenderer, _scene: Scene, _camera: Camera): void {
    this.#current.render();
  }

  /**
   * Compiles the scene's materials side by side, leaving the page time to breathe, then draws
   * every variant, so none is compiled in the middle of the game. Twice: the variants share
   * effects, and three.js compiles those again when a variant comes back for the first time.
   */
  async warmUp(renderer: WebGPURenderer): Promise<void> {
    await this.#scenePass.compileAsync(renderer);
    const variants = [...new Set([this.#far, this.#close, this.#near])];
    for (const pipeline of [...variants, ...variants]) {
      pipeline.render();
      nextDrawing(renderer);
    }
  }

  dispose(): void {
    for (const pipeline of new Set([this.#far, this.#close, this.#near])) pipeline.dispose();
    for (const effect of this.#effects) effect.dispose();
    this.#scenePass.dispose();
  }
}

/**
 * The side of the drawn face that is seen (view space). The leaves' and the blades' own normals
 * lean up for the light's sake: measured from those, a leaf shaded itself in grains.
 */
function drawnFace(): Node<'vec3'> {
  const face = cross(dFdx(positionView), dFdy(positionView)).normalize();
  return face.mul(sign(face.dot(positionViewDirection))) as Node<'vec3'>;
}

/** The film's colours: cooler shadows, warm lights, a little less colour. */
function graded(c: Node<'vec3'>): Node<'vec3'> {
  const light = c.dot(vec3(0.2126, 0.7152, 0.0722)) as Node<'float'>;
  const tone = mix(vec3(0.97, 1.0, 1.02), vec3(1.05, 1.0, 0.92), smoothstep(0.03, 0.5, light));
  return mix(vec3(light), c, 0.88).mul(tone).mul(1.12) as Node<'vec3'>;
}

/** The glare and the darker frame, last in every variant. */
function finished(
  renderer: WebGPURenderer,
  picture: Node<'vec4'>,
  glare: ReturnType<typeof bloom> | null,
): RenderPipeline {
  const lit = glare ? (picture.add(glare) as Node<'vec4'>) : picture;
  const corner = screenUV.sub(0.5).length();
  const frame = float(1).sub(corner.mul(corner).mul(VIGNETTE));
  const pipeline = new RenderPipeline(renderer);
  pipeline.outputNode = vec4(
    FILM ? graded(lit.rgb.mul(frame) as Node<'vec3'>) : lit.rgb.mul(frame),
    1,
  );
  return pipeline;
}
