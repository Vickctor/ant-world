import {
  cameraPosition,
  dot,
  float,
  normalize,
  normalWorld,
  positionWorld,
  pow,
  screenUV,
  smoothstep,
  texture,
  uv,
  vec3,
} from 'three/tsl';
import {
  DataTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshBasicNodeMaterial,
  RedFormat,
  RepeatWrapping,
} from 'three/webgpu';
import { tileableNoise } from '../tileableNoise';

const SMUDGE_SIZE = 128;

/**
 * The farm glass (docs/ASSETS.md): one transparent pane without depth writes. Opacity is a
 * smudge mask, a Fresnel rim and a fake window reflection that slides with the view; there
 * is no refraction, which would need an extra scene pass.
 */
export class GlassMaterial extends MeshBasicNodeMaterial {
  readonly #smudge: DataTexture;

  constructor() {
    super();
    this.#smudge = new DataTexture(
      tileableNoise(SMUDGE_SIZE, 11, 3, 4),
      SMUDGE_SIZE,
      SMUDGE_SIZE,
      RedFormat,
    );
    this.#smudge.wrapS = RepeatWrapping;
    this.#smudge.wrapT = RepeatWrapping;
    this.#smudge.minFilter = LinearMipmapLinearFilter;
    this.#smudge.magFilter = LinearFilter;
    this.#smudge.generateMipmaps = true;
    this.#smudge.needsUpdate = true;

    const toCamera = normalize(cameraPosition.sub(positionWorld));
    const facing = dot(toCamera, normalWorld).abs();
    const fresnel = pow(float(1).sub(facing), 5);
    const smudge = smoothstep(0.55, 0.85, texture(this.#smudge, uv().mul(3)).r);
    const slide = screenUV.x.add(screenUV.y.mul(0.6)).add(toCamera.x.mul(0.8));
    const reflection = smoothstep(0.45, 0.5, slide).sub(smoothstep(0.62, 0.7, slide));

    this.colorNode = vec3(0.86, 0.9, 0.95);
    this.opacityNode = float(0.025)
      .add(smudge.mul(0.07))
      .add(fresnel.mul(0.3))
      .add(reflection.mul(0.05));
    this.transparent = true;
    this.depthWrite = false;
    this.side = DoubleSide;
  }

  override dispose(): void {
    this.#smudge.dispose();
    super.dispose();
  }
}
