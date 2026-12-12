import {
  attribute,
  dot,
  int,
  ivec2,
  mix,
  normalGeometry,
  normalize,
  normalLocal,
  positionGeometry,
  positionLocal,
  select,
  textureLoad,
  uniform,
} from 'three/tsl';
import {
  Color,
  type DataTexture,
  MeshStandardNodeMaterial,
  type Node,
  type NodeBuilder,
} from 'three/webgpu';

/**
 * The ant crowd material (docs/ASSETS.md, "A hangyatömeg rajzolása"): one draw call for every
 * ant, skinned on the GPU from the bone table. Each vertex belongs to one rigid bone; the
 * instance attributes say where the ant is and which frames of which clips it shows.
 *
 * Geometry attributes: `position`, `normal`, `boneShade` (bone index, colour shade).
 * Instance attributes: `iPosScale` (mm, uniform scale), `iQuat` (orientation),
 * `iAnim` (frame A, frame B, blend A→B, crop fill), `iLook` (unorm8: palette, brightness, flags, spare).
 *
 * The shadow pass reuses the same position node, so animated poses cast correct shadows.
 */
export class CrowdMaterial extends MeshStandardNodeMaterial {
  readonly #position: Node<'vec3'>;
  readonly #normal: Node<'vec3'>;

  constructor(boneTable: DataTexture) {
    super();
    const boneShade = attribute('boneShade', 'vec2');
    const posScale = attribute('iPosScale', 'vec4');
    const orientation = attribute('iQuat', 'vec4');
    const anim = attribute('iAnim', 'vec4');
    const look = attribute('iLook', 'vec4');

    const row = int(boneShade.x).mul(2);
    const rotationA = textureLoad(boneTable, ivec2(int(anim.x), row));
    const translationA = textureLoad(boneTable, ivec2(int(anim.x), row.add(1))).xyz;
    const rotationB = textureLoad(boneTable, ivec2(int(anim.y), row));
    const translationB = textureLoad(boneTable, ivec2(int(anim.y), row.add(1))).xyz;
    // Normalised lerp on the shorter arc: cheap and smooth enough for a 0.15 s crossfade.
    const alignedB = select(dot(rotationA, rotationB).lessThan(0), rotationB.negate(), rotationB);
    const rotation = normalize(mix(rotationA, alignedB, anim.z)).toVar('boneRotation');
    const translation = mix(translationA, translationB, anim.z);

    const skinned = rotateByQuat(rotation, positionGeometry).add(translation);
    this.#position = rotateByQuat(orientation, skinned.mul(posScale.w)).add(posScale.xyz);
    this.#normal = rotateByQuat(orientation, rotateByQuat(rotation, normalGeometry));
    this.castShadowPositionNode = this.#position;

    const dark = uniform(new Color(0.03, 0.024, 0.02));
    const warm = uniform(new Color(0.09, 0.045, 0.025));
    this.colorNode = mix(dark, warm, look.x).mul(boneShade.y).mul(look.y.mul(0.12).add(0.94));
    this.roughness = 0.38;
    this.metalness = 0;
  }

  override setupPosition(_builder: NodeBuilder): Node<'vec3'> {
    positionLocal.assign(this.#position);
    normalLocal.assign(this.#normal);
    return positionLocal;
  }
}

/** v + w·t + q.xyz × t, with t = 2·(q.xyz × v): rotation by a unit quaternion. */
function rotateByQuat(q: Node<'vec4'>, v: Node<'vec3'>): Node<'vec3'> {
  const t = q.xyz.cross(v).mul(2);
  return v.add(t.mul(q.w)).add(q.xyz.cross(t));
}
