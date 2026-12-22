import {
  attribute,
  float,
  hash,
  instanceIndex,
  mix,
  normalMap,
  positionGeometry,
  positionLocal,
  sin,
  smoothstep,
  texture,
  uniform,
  uv,
  vec3,
} from 'three/tsl';
import { DoubleSide, MeshSSSNodeMaterial, type Node } from 'three/webgpu';
import type { LeafScan } from './ScanTextures';

/** Grass blades: ribbed, glossy, glowing against the light, bending in a light wind. */
export class BladeMaterial extends MeshSSSNodeMaterial {
  readonly time = uniform(0);

  constructor() {
    super();
    const along = uv().y;
    const own = hash(instanceIndex);
    const green = mix(vec3(0.045, 0.1, 0.016), vec3(0.16, 0.26, 0.045), along);
    const dry = mix(vec3(0.3, 0.24, 0.1), vec3(0.42, 0.34, 0.16), along);
    const ribs = sin(uv().x.mul(70)).mul(0.07).add(1);
    const age = smoothstep(0.72, 0.98, own.add(along.mul(0.12)));
    const colour = mix(green.mul(own.mul(0.5).add(0.75)), dry, age).mul(ribs);
    this.colorNode = colour;
    this.roughness = 0.46;
    this.side = DoubleSide;
    this.thicknessColorNode = colour.mul(vec3(1.5, 1.7, 0.7));
    this.thicknessDistortionNode = float(0.25);
    this.thicknessAmbientNode = float(0.12);
    this.thicknessAttenuationNode = float(1);
    this.thicknessPowerNode = float(3);
    this.thicknessScaleNode = float(2.2);
    const sway = sin(this.time.mul(1.3).add(own.mul(40)))
      .mul(along.mul(along))
      .mul(0.035);
    this.positionNode = positionLocal.add(vec3(sway.mul(positionGeometry.y), 0, sway));
  }
}

/** Scanned leaves cut out of their atlas; `uv` picks the leaf. */
export class LeafMaterial extends MeshSSSNodeMaterial {
  constructor(scan: LeafScan, options: { readonly shine: number; readonly through: number }) {
    super();
    const map = texture(scan.color, uv());
    const tone = attribute('tone', 'float') as Node<'float'>;
    this.colorNode = map.rgb.mul(tone);
    this.opacityNode = map.a;
    this.alphaTest = 0.5;
    this.normalNode = normalMap(texture(scan.normal, uv()));
    this.roughness = 1 - options.shine;
    this.side = DoubleSide;
    this.thicknessColorNode = map.rgb.mul(options.through);
    this.thicknessDistortionNode = float(0.2);
    this.thicknessAmbientNode = float(0.1);
    this.thicknessAttenuationNode = float(1);
    this.thicknessPowerNode = float(3);
    this.thicknessScaleNode = float(2);
  }
}
