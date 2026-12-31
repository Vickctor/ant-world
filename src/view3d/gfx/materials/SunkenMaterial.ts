import {
  attribute,
  cameraPosition,
  cameraProjectionMatrix,
  cameraViewMatrix,
  length,
  modelWorldMatrix,
  positionLocal,
  uniform,
  varying,
  vec2,
  vec4,
} from 'three/tsl';
import { MeshStandardNodeMaterial, type Node, Vector4 } from 'three/webgpu';

/** So much nearer than the ground over it. */
const BEFORE = 0.997;

/**
 * What is down in an antlion's pit (MV-04): it is seen where it is, but drawn as near as
 * the flat ground over the pit, so that does not hide it; past the rim the ground does. Geometry attribute `shade`: its colour (linear).
 */
export class SunkenMaterial extends MeshStandardNodeMaterial {
  /** The pit's middle on the ground (x, y, z) and its radius (mm). */
  readonly pit = uniform(new Vector4(0, 0, 0, 1));

  constructor(roughness: number) {
    super();
    const place = modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz;
    // Up the line of sight to where it crosses the ground: the same spot on the screen.
    const above = cameraPosition.y.sub(this.pit.y).max(0.1);
    const share = above.div(cameraPosition.y.sub(place.y).max(0.1));
    const eased = place.sub(cameraPosition).mul(share.min(1).mul(BEFORE)).add(cameraPosition);
    this.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(eased, 1)));
    // Past the rim the ground is before it.
    const at = varying(place);
    const cut = above.div(cameraPosition.y.sub(at.y).max(0.1));
    const crossing = vec2(cameraPosition.x, cameraPosition.z).add(
      vec2(at.x.sub(cameraPosition.x), at.z.sub(cameraPosition.z)).mul(cut),
    );
    const out = length(crossing.sub(vec2(this.pit.x, this.pit.z)));
    const buried = at.y.lessThan(this.pit.y);
    this.maskNode = buried.not().or(out.lessThan(this.pit.w)) as Node<'bool'>;
    this.colorNode = attribute('shade', 'vec3') as Node<'vec3'>;
    this.roughness = roughness;
    this.metalness = 0;
    // Drawn after the pit, which is seen through at its edge.
    this.transparent = true;
  }
}
