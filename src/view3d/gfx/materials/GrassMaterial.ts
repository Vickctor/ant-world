import {
  attribute,
  cos,
  fract,
  mix,
  normalGeometry,
  normalize,
  normalLocal,
  positionGeometry,
  positionLocal,
  sin,
  smoothstep,
  step,
  uniform,
  vec3,
} from 'three/tsl';
import {
  Color,
  DoubleSide,
  MeshStandardNodeMaterial,
  type Node,
  type NodeBuilder,
} from 'three/webgpu';
import type { GroundVeil } from '../GardenVeil';
import type { SeasonLook } from '../SeasonLook';

/** How far a blade tip sways in the wind, per unit of tuft height scale (mm). */
const WIND_SWAY_MM = 3.2;
/** Dew (M1-12): a dry blade's roughness, a wet tip's, and the share of tips that glint. */
const DRY_ROUGHNESS = 0.78;
const WET_ROUGHNESS = 0.28;
const GLINT_SHARE = 0.11;
const GLINT_STRENGTH = 0.6;
/** How far a wet blade pales towards the silver of the drops. */
const WET_PALE = 0.3;

/**
 * Instanced grass tufts (docs/ASSETS.md, "Fű"). Every tuft shares one small mesh; the instance
 * says where it stands, how it is turned and scaled, its colour variation and wind phase.
 * The blades bend with the square of their height, so the base stays put.
 *
 * Geometry attributes: `position`, `normal`, `bladeT` (0 base … 1 tip).
 * Instance attributes: `iTuftA` (x, y, z in mm, rotation), `iTuftB` (height scale, width
 * scale, dryness 0–1, wind phase).
 *
 * Dew (M1-12) wets the blades towards their tips: they turn glossy and a little paler, and a
 * few tips glint.
 */
export class GrassMaterial extends MeshStandardNodeMaterial {
  /** Wind time in seconds; frozen scenes keep it fixed. */
  readonly time = uniform(0);
  /** How much dew lies on the grass, 0 … 1. */
  readonly dew = uniform(0);
  readonly #position: Node<'vec3'>;
  readonly #normal: Node<'vec3'>;

  /**
   * `veil`: pales the tufts that stand where no ant walked lately (MS-04); `look`: the season's
   * greens, the frost on the blades and the snow at their foot (M4-01b).
   */
  constructor(veil: GroundVeil | null = null, look: SeasonLook | null = null) {
    super();
    const tuftA = attribute('iTuftA', 'vec4');
    const tuftB = attribute('iTuftB', 'vec4');
    const t = attribute('bladeT', 'float');

    const c = cos(tuftA.w);
    const s = sin(tuftA.w);
    const lx = positionGeometry.x.mul(tuftB.y);
    const ly = positionGeometry.y.mul(tuftB.x);
    const lz = positionGeometry.z.mul(tuftB.y);
    const gust = sin(this.time.mul(1.7).add(tuftB.w).add(tuftA.x.mul(0.013)))
      .mul(0.65)
      .add(sin(this.time.mul(2.9).add(tuftB.w.mul(1.3)).add(tuftA.z.mul(0.021))).mul(0.35));
    const sway = t.mul(t).mul(gust).mul(tuftB.x).mul(WIND_SWAY_MM);
    this.#position = vec3(
      lx.mul(c).add(lz.mul(s)).add(sway.mul(0.8)),
      ly,
      lz.mul(c).sub(lx.mul(s)).add(sway.mul(0.6)),
    ).add(tuftA.xyz);
    const n = normalGeometry;
    this.#normal = normalize(vec3(n.x.mul(c).add(n.z.mul(s)), n.y, n.z.mul(c).sub(n.x.mul(s))));

    const base = uniform(new Color(0.11, 0.25, 0.06));
    const tip = uniform(new Color(0.42, 0.62, 0.17));
    const dry = uniform(new Color(0.62, 0.6, 0.27));
    const green = mix(base, tip, t);
    const wet = this.dew.mul(smoothstep(0.3, 1, t));
    const pale = uniform(new Color(0.72, 0.82, 0.86));
    const colour = mix(green, dry, tuftB.z.mul(0.3)).mul(t.mul(0.35).add(0.65));
    const wetBlade = mix(colour, pale, wet.mul(WET_PALE));
    // Frost on the whole blade, the tip most; the snow buries the blades' foot (`t` low).
    const seen = look
      ? look.bury(look.frost(look.plants(wetBlade), t.mul(0.5).add(0.5)), smoothstep(0.55, 0.05, t))
      : wetBlade;
    this.colorNode = veil ? veil.over(seen, tuftA.x, tuftA.z) : seen;
    this.roughnessNode = mix(DRY_ROUGHNESS, WET_ROUGHNESS, wet);
    // A drop on a few tips, picked by the tuft's place and the blade's own corner.
    const pick = fract(
      sin(tuftA.x.mul(12.9898).add(tuftA.z.mul(78.233)).add(positionGeometry.x.mul(37.719))).mul(
        43758.5453,
      ),
    );
    const glint = step(1 - GLINT_SHARE, pick)
      .mul(smoothstep(0.7, 1, t))
      .mul(this.dew);
    this.emissiveNode = vec3(0.85, 0.92, 1).mul(glint.mul(GLINT_STRENGTH));
    this.side = DoubleSide;
    this.metalness = 0;
  }

  override setupPosition(_builder: NodeBuilder): Node<'vec3'> {
    positionLocal.assign(this.#position);
    normalLocal.assign(this.#normal);
    return positionLocal;
  }
}
