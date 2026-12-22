import {
  attribute,
  bumpMap,
  float,
  mx_noise_float,
  normalView,
  positionGeometry,
  positionViewDirection,
  uniform,
  vec3,
} from 'three/tsl';
import { Color, MeshPhysicalNodeMaterial, type Node, Vector3 } from 'three/webgpu';

/** Fine pits of the shell, per mm, and how deep they look. */
const PITS_PER_MM = 42;
const PIT_DEPTH = 0.0032;

/**
 * An insect's shell: dark and glossy under a silky down, with thin parts (legs, jaws, hairs,
 * brood) letting some light through. Colour, roughness and softness come from the vertices
 * (`SurfaceMesh`), so one material draws every part.
 */
export class ChitinMaterial extends MeshPhysicalNodeMaterial {
  /** Direction towards the sun in view space, for the light shining through. */
  readonly sunView = uniform(new Vector3(0, 1, 0));

  constructor(options: { readonly down: number; readonly glow: number }) {
    super();
    const surface = attribute('surface', 'vec2') as Node<'vec2'>;
    const colour = attribute('color', 'vec3') as Node<'vec3'>;
    // Stretched along the body: the down lies in one direction.
    const pits = mx_noise_float(positionGeometry.mul(vec3(1, 1, 0.3)).mul(PITS_PER_MM));
    const broad = mx_noise_float(positionGeometry.mul(5)).mul(0.16).add(1);
    this.colorNode = colour.mul(broad);
    this.roughnessNode = surface.x.add(pits.mul(0.12)).clamp(0.08, 1);
    this.normalNode = bumpMap(pits.mul(PIT_DEPTH) as Node<'float'>, float(1));
    this.clearcoat = 0.4;
    this.clearcoatRoughness = 0.3;
    this.sheen = options.down;
    this.sheenRoughness = 0.42;
    this.sheenColor = new Color(0.36, 0.27, 0.17);
    this.metalness = 0;
    // Light from behind shines through what is thin; the rims more than the middle.
    const behind = positionViewDirection.dot(this.sunView.negate()).mul(0.5).add(0.5).pow(3);
    const rim = float(1).sub(normalView.dot(positionViewDirection).saturate()).pow(2);
    const through = behind.mul(0.8).add(rim.mul(0.35)).add(0.08);
    this.emissiveNode = colour
      .mul(surface.y)
      .mul(through)
      .mul(vec3(1.0, 0.72, 0.46))
      .mul(options.glow);
  }
}
