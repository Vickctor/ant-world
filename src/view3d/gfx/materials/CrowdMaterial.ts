import {
  abs,
  attribute,
  bumpMap,
  float,
  int,
  ivec2,
  mx_noise_float,
  normalGeometry,
  normalLocal,
  positionGeometry,
  positionLocal,
  select,
  smoothstep,
  textureLoad,
  uniform,
  vec3,
} from 'three/tsl';
import {
  Color,
  type DataTexture,
  MeshSSSNodeMaterial,
  type Node,
  type NodeBuilder,
  Vector3,
} from 'three/webgpu';
import type { CrowdCoat } from '../../crowd/crowdMesh';
import { FILM } from '../filmLook';
import { skinCrowdVertex } from './crowdSkinning';
import type { HeadGesture } from './headGesture';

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

/** Fine pits of the shell, per mm, and how deep they look. */
const PITS_PER_MM = 42;
const PIT_DEPTH = 0.0032;

/** An ant's silky, varnished shell. */
const ANT_COAT: CrowdCoat = { metalness: 0, clearcoat: 0.4, sheen: 0.28 };

/** `flat`: the loading placeholder; `far` and `near`: a smooth shell. */
export type CrowdFinish = 'flat' | 'far' | 'near';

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
export class CrowdMaterial extends MeshSSSNodeMaterial {
  readonly #position: Node<'vec3'>;
  readonly #normal: Node<'vec3'>;

  constructor(
    boneTable: DataTexture,
    colorTable: DataTexture,
    gaster: GasterSwell,
    finish: CrowdFinish = 'flat',
    coat: CrowdCoat = ANT_COAT,
    gesture: HeadGesture | null = null,
  ) {
    super();
    const bonePart = attribute('bonePart', 'vec2');
    const anim = attribute('iAnim', 'vec4');
    const look = attribute('iLook', 'vec4');

    // The crop's fill stretches the gaster's vertices away from its front. A uniform: with the
    // numbers left out of its code, every creature's shader is the same one.
    const pivot = uniform(new Vector3(...gaster.pivot));
    const growth = vec3(gaster.across, gaster.across, gaster.along).mul(anim.w).add(1);
    const swollen = pivot.add(positionGeometry.sub(pivot).mul(growth));
    const isGaster = abs(bonePart.x.sub(gaster.bone)).lessThan(0.5);
    const swelled = select(isGaster, swollen, positionGeometry) as Node<'vec3'>;
    const bone = bonePart.x as Node<'float'>;
    const local = gesture ? gesture.apply(bone, swelled, false) : swelled;
    const facing = gesture ? gesture.apply(bone, normalGeometry, true) : normalGeometry;

    const vertex = skinCrowdVertex(
      boneTable,
      int(bonePart.x.add(0.5)),
      local,
      facing,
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
    if (finish !== 'flat') this.#shell(finish === 'near', coat);
  }

  /**
   * The smooth shell of ants (MR-03) and insects (MR-06): the colour, the gloss and what light shines through come
   * from the vertices (`CrowdShell`); near the camera, fine pits and a silky down too.
   */
  #shell(near: boolean, coat: CrowdCoat): void {
    const surface = attribute('surface', 'vec2');
    const colour = (this.colorNode as Node<'vec3'>).mul(attribute('tint', 'vec3'));
    this.colorNode = colour;
    this.roughnessNode = surface.x;
    this.thicknessColorNode = colour.mul(vec3(1, 0.72, 0.46)).mul(surface.y);
    this.thicknessDistortionNode = float(0.15);
    this.thicknessAmbientNode = float(0.05);
    this.thicknessAttenuationNode = float(1);
    this.thicknessPowerNode = float(3);
    this.thicknessScaleNode = float(2.5);
    this.metalness = coat.metalness;
    if (!near) return;
    if (FILM) {
      this.#silk(surface.x as Node<'float'>, colour);
      return;
    }
    // Stretched along the body: the down lies in one direction. The rest pose keeps it still.
    const pits = mx_noise_float(positionGeometry.mul(vec3(1, 1, 0.3)).mul(PITS_PER_MM));
    this.roughnessNode = surface.x.add(pits.mul(0.12)).clamp(0.08, 1);
    this.normalNode = bumpMap(pits.mul(PIT_DEPTH) as Node<'float'>, float(1));
    this.clearcoat = coat.clearcoat;
    this.clearcoatRoughness = 0.3;
    this.sheen = coat.sheen;
    this.sheenRoughness = 0.42;
    this.sheenColor = new Color(0.36, 0.27, 0.17);
  }

  /**
   * The film's cuticle: a net of fine cells, and short down lying along the body. Its sheen stays
   * faint: a strong one draws a soil-coloured rim round the ant, and she is lost on the ground.
   */
  #silk(rough: Node<'float'>, colour: Node<'vec3'>): void {
    const at = positionGeometry;
    const cells = mx_noise_float(at.mul(60));
    const down = mx_noise_float(at.mul(vec3(95, 95, 13)));
    const strand = down.max(0).pow(1.5);
    this.colorNode = colour.add(vec3(0.016, 0.011, 0.006).mul(strand)) as Node<'vec3'>;
    this.roughnessNode = rough.add(cells.mul(0.07)).add(strand.mul(0.12)).clamp(0.16, 1);
    this.normalNode = bumpMap(cells.mul(0.0011).add(down.mul(0.0026)) as Node<'float'>, float(1));
    // The varnish is on the smooth plates alone: on the jaws' flat faces it flashed white.
    this.clearcoatNode = smoothstep(0.58, 0.38, rough).mul(0.4) as Node<'float'>;
    this.clearcoatRoughness = 0.32;
    this.sheen = 0.3;
    this.sheenRoughness = 0.38;
    this.sheenColor = new Color(0.24, 0.23, 0.22);
  }

  override setupPosition(_builder: NodeBuilder): Node<'vec3'> {
    positionLocal.assign(this.#position);
    normalLocal.assign(this.#normal);
    return positionLocal;
  }
}
