import {
  abs,
  attribute,
  cameraViewMatrix,
  cos,
  float,
  fract,
  mix,
  normalGeometry,
  normalize,
  normalLocal,
  positionGeometry,
  positionLocal,
  positionView,
  sin,
  smoothstep,
  step,
  uniform,
  vec3,
} from 'three/tsl';
import { Color, DoubleSide, MeshSSSNodeMaterial, type Node, type NodeBuilder } from 'three/webgpu';
import { FILM } from '../filmLook';
import type { GroundVeil } from '../GardenVeil';
import type { GrassParting } from '../GrassParting';
import type { SeasonLook } from '../SeasonLook';

/** How far a blade tip sways in the wind, per unit of tuft height scale (mm). */
const WIND_SWAY_MM = 3.2;
/** Dew (M1-12): a dry blade's roughness, a wet tip's, and the share of tips that glint. */
const DRY_ROUGHNESS = FILM ? 0.55 : 0.62;
const WET_ROUGHNESS = 0.28;
const GLINT_SHARE = 0.11;
const GLINT_STRENGTH = 0.22;
const DROP_ROUGHNESS = 0.05;
/** How far a wet blade pales towards the silver of the drops. */
const WET_PALE = 0.3;

/**
 * Instanced grass tufts (docs/ASSETS.md, "Fű"). Every tuft shares one small mesh; the instance
 * says where it stands, how it is turned and scaled, its colour variation and wind phase.
 * The blades bend with the square of their height, so the base stays put.
 *
 * Geometry attributes: `position`, `normal`, `bladeT` (0 base … 1 tip), `bladeU` (−1 … 1 across).
 * Instance attributes: `iTuftA` (x, y, z in mm, rotation), `iTuftB` (height scale, width
 * scale, dryness 0–1, wind phase).
 *
 * Dew (M1-12) wets the blades towards their tips: they turn glossy and a little paler, and a
 * few tips glint. A blade is ribbed along, darker at its vein, and lets the sun through (MR-04).
 */
export class GrassMaterial extends MeshSSSNodeMaterial {
  /** Wind time in seconds; frozen scenes keep it fixed. */
  readonly time = uniform(0);
  /** How much dew lies on the grass, 0 … 1. */
  readonly dew = uniform(0);
  readonly #position: Node<'vec3'>;
  readonly #normal: Node<'vec3'>;

  /**
   * `veil`: pales the tufts that stand where no ant walked lately (MS-04); `look`: the season's
   * greens, the frost on the blades and the snow at their foot (M4-01b);
   * `parting`: how low they are drawn near the ground (M7-05).
   */
  constructor(
    veil: GroundVeil | null = null,
    look: SeasonLook | null = null,
    parting: GrassParting | null = null,
  ) {
    super();
    const tuftA = attribute('iTuftA', 'vec4');
    const tuftB = attribute('iTuftB', 'vec4');
    const t = attribute('bladeT', 'float');
    const u = attribute('bladeU', 'float');

    const c = cos(tuftA.w);
    const s = sin(tuftA.w);
    const lx = positionGeometry.x.mul(tuftB.y);
    const ly = positionGeometry.y.mul(tuftB.x);
    const lz = positionGeometry.z.mul(tuftB.y);
    const gust = sin(this.time.mul(1.7).add(tuftB.w).add(tuftA.x.mul(0.013)))
      .mul(0.65)
      .add(sin(this.time.mul(2.9).add(tuftB.w.mul(1.3)).add(tuftA.z.mul(0.021))).mul(0.35));
    const sway = t.mul(t).mul(gust).mul(tuftB.x).mul(WIND_SWAY_MM);
    const blade = vec3(
      lx.mul(c).add(lz.mul(s)).add(sway.mul(0.8)),
      ly,
      lz.mul(c).sub(lx.mul(s)).add(sway.mul(0.6)),
    ) as Node<'vec3'>;
    const stands = parting ? parting.bent(parting.lower(blade), tuftA.xz as Node<'vec2'>) : blade;
    this.#position = stands.add(tuftA.xyz);
    const n = normalGeometry;
    this.#normal = normalize(vec3(n.x.mul(c).add(n.z.mul(s)), n.y, n.z.mul(c).sub(n.x.mul(s))));

    const wet = this.dew.mul(smoothstep(0.3, 1, t));
    const pale = uniform(new Color(0.72, 0.82, 0.86));
    const colour = bladeColour(t, u, tuftB.z);
    const wetBlade = mix(colour, pale, wet.mul(WET_PALE));
    // Frost on the whole blade, the tip most; the snow buries the blades' foot (`t` low).
    const seen = look
      ? look.bury(look.frost(look.plants(wetBlade), t.mul(0.5).add(0.5)), smoothstep(0.55, 0.05, t))
      : wetBlade;
    this.colorNode = veil ? veil.over(seen, tuftA.x, tuftA.z) : seen;
    const drops = this.#drops(tuftA.xz, t);
    this.roughnessNode = mix(mix(DRY_ROUGHNESS, WET_ROUGHNESS, wet), DROP_ROUGHNESS, drops);
    this.emissiveNode = vec3(0.85, 0.92, 1).mul(drops.mul(GLINT_STRENGTH)) as Node<'vec3'>;
    this.side = DoubleSide;
    this.metalness = 0;
    // Lit from above on both its sides: turned round, a blade's back was lit from the soil, black.
    if (FILM) this.normalNode = this.#normal.transformDirection(cameraViewMatrix) as Node<'vec3'>;
    // Down in the tuft no sky is mirrored: it turned the blades' feet blue.
    if (FILM) this.specularIntensityNode = smoothstep(0.1, 0.75, t).mul(0.22);
    if (look?.fine) this.#shineThrough(this.colorNode as Node<'vec3'>, t);
  }

  /** A drop on a few tips, picked by the tuft's place and the blade's own corner. */
  #drops(place: Node<'vec2'>, t: Node<'float'>): Node<'float'> {
    const pick = fract(
      sin(place.x.mul(12.9898).add(place.y.mul(78.233)).add(positionGeometry.x.mul(37.719))).mul(
        43758.5453,
      ),
    );
    return step(1 - GLINT_SHARE, pick)
      .mul(smoothstep(0.7, 1, t))
      .mul(this.dew) as Node<'float'>;
  }

  /** Against the sun a blade glows, the thin tip most. */
  #shineThrough(colour: Node<'vec3'>, t: Node<'float'>): void {
    this.thicknessColorNode = colour
      .mul(vec3(1.5, 1.6, 0.6))
      .mul(t.mul(0.8).add(0.2)) as Node<'vec3'>;
    this.thicknessDistortionNode = float(0.3);
    this.thicknessAmbientNode = float(0.1);
    this.thicknessAttenuationNode = float(1);
    this.thicknessPowerNode = float(3);
    this.thicknessScaleNode = float(FILM ? 1.3 : 2);
  }

  override setupPosition(_builder: NodeBuilder): Node<'vec3'> {
    positionLocal.assign(this.#position);
    normalLocal.assign(this.#normal);
    return positionLocal;
  }
}

/** Pale at its foot where it comes out of its sheath, ribbed along its vein; some tufts are yellower, the oldest tips dry. */
function bladeColour(t: Node<'float'>, u: Node<'float'>, dryness: Node<'float'>): Node<'vec3'> {
  if (FILM) {
    const foot = vec3(0.19, 0.17, 0.075);
    const deep = mix(vec3(0.045, 0.095, 0.018), vec3(0.085, 0.12, 0.026), dryness);
    const top = mix(vec3(0.13, 0.215, 0.04), vec3(0.24, 0.25, 0.075), dryness);
    const straw = vec3(0.33, 0.25, 0.12);
    const old = smoothstep(0.62, 1.02, dryness.mul(0.75).add(t.mul(0.35)));
    const line = smoothstep(0.12, 0.02, abs(u));
    // The ribs only where they can be seen: from afar they were noise.
    const near = smoothstep(420, 120, positionView.z.negate());
    const rib = line
      .mul(0.45)
      .add(sin(u.mul(23)).mul(0.1))
      .mul(near)
      .add(1);
    return (
      mix(
        mix(mix(foot, deep, smoothstep(0, 0.2, t)), top, smoothstep(0.15, 1, t)),
        straw,
        old.mul(0.75),
      )
        // The sky's blue light reaches the feet, the sun does not: they keep a warm tone.
        .mul(mix(vec3(0.3, 0.29, 0.22), vec3(0.56), smoothstep(0, 0.6, t)))
        .mul(rib) as Node<'vec3'>
    );
  }
  const sheath = uniform(new Color(0.42, 0.42, 0.2));
  const base = uniform(new Color(0.15, 0.25, 0.055));
  const tip = uniform(new Color(0.27, 0.4, 0.085));
  const dry = uniform(new Color(0.46, 0.38, 0.17));
  const aged = smoothstep(0.55, 1, dryness.mul(0.75).add(t.mul(0.35)));
  // The vein is pale with a dark line at each side, the rest finely ribbed.
  const vein = smoothstep(0.1, 0.03, abs(u));
  const ribs = mix(float(0.7), float(1), smoothstep(0.08, 0.3, abs(u)))
    .add(vein.mul(0.5))
    .mul(sin(u.mul(23)).mul(0.1).add(1));
  const green = mix(mix(base, tip, t), sheath, smoothstep(0.3, 0.03, t).mul(0.8));
  return mix(green, dry, dryness.mul(0.16).add(aged.mul(0.6)))
    .mul(t.mul(0.25).add(0.75))
    .mul(ribs) as Node<'vec3'>;
}
