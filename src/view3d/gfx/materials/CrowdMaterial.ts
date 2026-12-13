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
} from 'three/tsl';
import {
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
 * Geometry attributes: `position`, `normal`, `bonePart` (bone index, body part).
 * Instance attributes: `iPosScale` (mm, uniform scale), `iQuat` (orientation),
 * `iAnim` (frame A, frame B, blend A→B, crop fill), `iLook` (unorm8: look row, brightness,
 * flags, spare). The colour comes from the colour table (crowd/antColors.ts): x = part,
 * y = look row, so species and looks change without touching the mesh.
 *
 * The shadow pass reuses the same position node, so animated poses cast correct shadows.
 */
export class CrowdMaterial extends MeshStandardNodeMaterial {
  readonly #position: Node<'vec3'>;
  readonly #normal: Node<'vec3'>;

  constructor(boneTable: DataTexture, colorTable: DataTexture) {
    super();
    const bonePart = attribute('bonePart', 'vec2');
    const posScale = attribute('iPosScale', 'vec4');
    const orientation = attribute('iQuat', 'vec4');
    const anim = attribute('iAnim', 'vec4');
    const look = attribute('iLook', 'vec4');

    const row = int(bonePart.x).mul(2);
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

    const lookRow = int(look.x.mul(255).add(0.5));
    const base = textureLoad(colorTable, ivec2(int(bonePart.y.add(0.5)), lookRow)).rgb;
    this.colorNode = base.mul(look.y.mul(0.12).add(0.94));
    // Glossy chitin, but a coarse level's large flat facets must not flash white.
    this.roughness = 0.5;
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
