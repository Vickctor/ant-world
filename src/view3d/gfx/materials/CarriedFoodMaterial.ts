import {
  attribute,
  int,
  normalGeometry,
  normalLocal,
  positionGeometry,
  positionLocal,
  select,
  uniformArray,
  vec3,
} from 'three/tsl';
import {
  Color,
  type DataTexture,
  MeshStandardNodeMaterial,
  type Node,
  type NodeBuilder,
} from 'three/webgpu';
import { skinCrowdVertex } from './crowdSkinning';

/**
 * The bites the ants carry (M1-06, docs/ASSETS.md "A hangyatömeg rajzolása"): a second draw
 * call over the crowd's own instance buffer. Its small mesh rides on the mouth socket bone,
 * so it follows every step of the head; an ant that carries nothing (`iLook.z` = 0) folds
 * it to a point. The colour is per carried code (1 + food kind), from `colors` (sRGB hex).
 */
export class CarriedFoodMaterial extends MeshStandardNodeMaterial {
  readonly #position: Node<'vec3'>;
  readonly #normal: Node<'vec3'>;

  constructor(boneTable: DataTexture, mouthBone: number, colors: readonly string[]) {
    super();
    const look = attribute('iLook', 'vec4');
    const code = int(look.z.mul(255).add(0.5));
    const carried = code.greaterThan(0);
    const vertex = skinCrowdVertex(
      boneTable,
      int(mouthBone),
      positionGeometry,
      normalGeometry,
      attribute('iAnim', 'vec4'),
      attribute('iPosScale', 'vec4'),
      attribute('iQuat', 'vec4'),
    );
    this.#position = select(carried, vertex.position, vec3(0, -1e4, 0));
    this.#normal = vertex.normal;
    this.castShadowPositionNode = this.#position;
    const table = uniformArray(
      colors.map((hex) => new Color(hex)),
      'color' as const,
    );
    this.colorNode = table.element(code);
    this.roughness = 0.8;
    this.metalness = 0;
  }

  override setupPosition(_builder: NodeBuilder): Node<'vec3'> {
    positionLocal.assign(this.#position);
    normalLocal.assign(this.#normal);
    return positionLocal;
  }
}
