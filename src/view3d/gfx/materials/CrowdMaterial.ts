import {
  abs,
  attribute,
  int,
  ivec2,
  normalGeometry,
  normalLocal,
  positionGeometry,
  positionLocal,
  select,
  textureLoad,
  vec3,
} from 'three/tsl';
import {
  type DataTexture,
  MeshStandardNodeMaterial,
  type Node,
  type NodeBuilder,
} from 'three/webgpu';
import { skinCrowdVertex } from './crowdSkinning';

/** Where the gaster swells from, and how much a full crop widens and lengthens it. */
export interface GasterSwell {
  /** The gaster's bone index (crowd/antRig.ts). */
  readonly bone: number;
  /** Rest pose, mm: the front of the gaster, where it meets the waist. */
  readonly pivot: readonly [number, number, number];
  /** Growth at a full crop: across (width and height) and along. */
  readonly across: number;
  readonly along: number;
}

/**
 * The ant crowd material (docs/ASSETS.md, "A hangyatömeg rajzolása"): one draw call for every
 * ant, skinned on the GPU from the bone table. Each vertex belongs to one rigid bone; the
 * instance attributes say where the ant is and which frames of which clips it shows.
 *
 * Geometry attributes: `position`, `normal`, `bonePart` (bone index, body part).
 * Instance attributes: `iPosScale` (mm, uniform scale), `iQuat` (orientation),
 * `iAnim` (frame A, frame B, blend A→B, crop fill), `iLook` (unorm8: look row, brightness,
 * carried bite, spare). The colour comes from the colour table (crowd/antColors.ts): x = part,
 * y = look row, so species and looks change without touching the mesh. A full crop swells
 * the gaster (M1-06): liquid food shows as a fuller abdomen, not as a carried thing.
 *
 * The shadow pass reuses the same position node, so animated poses cast correct shadows.
 */
export class CrowdMaterial extends MeshStandardNodeMaterial {
  readonly #position: Node<'vec3'>;
  readonly #normal: Node<'vec3'>;

  constructor(boneTable: DataTexture, colorTable: DataTexture, gaster: GasterSwell) {
    super();
    const bonePart = attribute('bonePart', 'vec2');
    const anim = attribute('iAnim', 'vec4');
    const look = attribute('iLook', 'vec4');

    // The crop's fill stretches the gaster's vertices away from its front.
    const pivot = vec3(...gaster.pivot);
    const growth = vec3(gaster.across, gaster.across, gaster.along).mul(anim.w).add(1);
    const swollen = pivot.add(positionGeometry.sub(pivot).mul(growth));
    const isGaster = abs(bonePart.x.sub(gaster.bone)).lessThan(0.5);
    const local = select(isGaster, swollen, positionGeometry);

    const vertex = skinCrowdVertex(
      boneTable,
      int(bonePart.x.add(0.5)),
      local,
      normalGeometry,
      anim,
      attribute('iPosScale', 'vec4'),
      attribute('iQuat', 'vec4'),
    );
    this.#position = vertex.position;
    this.#normal = vertex.normal;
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
