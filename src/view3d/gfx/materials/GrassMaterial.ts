import {
  attribute,
  cos,
  mix,
  normalGeometry,
  normalize,
  normalLocal,
  positionGeometry,
  positionLocal,
  sin,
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

/** How far a blade tip sways in the wind, per unit of tuft height scale (mm). */
const WIND_SWAY_MM = 3.2;

/**
 * Instanced grass tufts (docs/ASSETS.md, "Fű"). Every tuft shares one small mesh; the instance
 * says where it stands, how it is turned and scaled, its colour variation and wind phase.
 * The blades bend with the square of their height, so the base stays put.
 *
 * Geometry attributes: `position`, `normal`, `bladeT` (0 base … 1 tip).
 * Instance attributes: `iTuftA` (x, y, z in mm, rotation), `iTuftB` (height scale, width
 * scale, dryness 0–1, wind phase).
 */
export class GrassMaterial extends MeshStandardNodeMaterial {
  /** Wind time in seconds; frozen scenes keep it fixed. */
  readonly time = uniform(0);
  readonly #position: Node<'vec3'>;
  readonly #normal: Node<'vec3'>;

  constructor() {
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
    this.colorNode = mix(green, dry, tuftB.z.mul(0.3)).mul(t.mul(0.35).add(0.65));
    this.side = DoubleSide;
    this.roughness = 0.78;
    this.metalness = 0;
  }

  override setupPosition(_builder: NodeBuilder): Node<'vec3'> {
    positionLocal.assign(this.#position);
    normalLocal.assign(this.#normal);
    return positionLocal;
  }
}
