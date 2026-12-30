import {
  attribute,
  float,
  int,
  ivec2,
  mix,
  normalize,
  normalLocal,
  normalWorldGeometry,
  positionLocal,
  smoothstep,
  texture,
  textureLoad,
  transformNormalToView,
  uniform,
  vec2,
  vec3,
  vertexStage,
} from 'three/tsl';
import {
  DataTexture,
  MeshStandardNodeMaterial,
  NearestFilter,
  type Node,
  RGBAFormat,
  UnsignedByteType,
} from 'three/webgpu';
import type { SoilLook } from '../../soil/soilPalette';
import { FILM } from '../filmLook';
import { createMoistureTexture, writeMoisture } from '../moistureTexture';
import { closeUp, fromAfar, project, untiled } from '../realistic/project';
import type { ScanMaps } from '../realistic/ScanMaps';
import { gritTone, softened } from './GroundMaterial';

/** Ambient occlusion never darkens below this, so the black ants stay readable in tunnels. */
const MIN_OCCLUSION = FILM ? 0.32 : 0.55;
/** Tunnel walls behind the cut face are lighter and warmer (docs/ASSETS.md "Olvashatóság")… */
const WALL_GAIN = FILM ? 1.75 : 1.3;
const WALL_WARMTH = FILM ? ([0.1, 0.056, 0.024] as const) : ([0.05, 0.03, 0.012] as const);
/** …and smoothed by the ants: this much less of the scan's detail shows on them (MR-02). */
const WALL_SMOOTH = 0.55;
/** Dry soil is this much lighter, soaked soil this much darker (M1-09). */
const DRY_LIFT = 1.1;
const WET_SHADE = 0.68;
const WET_FROM = 0.2;
const SOAKED = 0.8;
/** Snow on the ground (M4-01b): a white band this thick at the slice's top (mm), and its colour. */
const SNOW_BAND_MM = 4;
const SNOW_COLOUR = [0.9, 0.93, 0.98] as const;
/** The scan repeats after this much soil (mm), and once more, tiny. */
const TILE_MM = { crumbs: FILM ? 210 : 52, grit: FILM ? 34 : 9.5 } as const;
const GRIT_BUMP = FILM ? 1.3 : 0.6;
/** How much of the crumbs' own relief is left from afar. */
const FAR_RELIEF = 0.7;
const ROUGHNESS = 0.95;

/** Where the nest's moisture field lies: the slice, from its top-left (slice mm). */
export interface SoilWetArea {
  readonly widthMm: number;
  readonly depthMm: number;
  readonly cols: number;
  readonly rows: number;
  readonly start: number;
}

/** The scanned earth of the nest; `close` lays it from all sides, else from the front only. */
export interface SoilSurface {
  readonly scan: ScanMaps;
  readonly close: boolean;
  /** Flat earth round the slice, never dug: fewer reads, as it fills half the picture. */
  readonly flat?: boolean;
}

/**
 * The nest soil (docs/ASSETS.md "Szelet háló"). The mesher's `soil` attribute holds the
 * material id, the depth behind the cut face and the occlusion; the vertex stage turns them
 * into a colour (by id from a small table, lighter tunnel walls, occlusion) and into how much
 * detail the soil shows; the fragment stage adds the scanned earth (MR-02), laid in slice mm, so
 * neither the chunks' borders nor a new mesh show. Moist soil is darker, dry soil lighter (the
 * nest's moisture field, M1-09). Snow on the garden shows as a thin white band along the top
 * (M4-01b). Lit, receives shadows. Without a `surface` it is plain colour (the measuring scene).
 */
export class SoilMaterial extends MeshStandardNodeMaterial {
  /** How white the ground lies under snow, 0 … 1 (M4-01b). */
  readonly snow = uniform(0);
  readonly #looks: DataTexture;
  readonly #wet: DataTexture;

  /** `looks`: by material id. */
  constructor(looks: readonly SoilLook[], area: SoilWetArea, surface: SoilSurface | null = null) {
    super();
    this.#looks = lookTable(looks);
    this.#wet = createMoistureTexture(area.cols, area.rows, area.start);

    const soil = attribute('soil', 'vec4');
    const id = int(soil.x.mul(255).add(0.5));
    const base = textureLoad(this.#looks, ivec2(id, int(0))).rgb;
    const lifted = base.mul(WALL_GAIN).add(vec3(...WALL_WARMTH));
    const inside = smoothstep(0.04, 0.3, soil.y);
    const occlusion = mix(float(MIN_OCCLUSION), float(1), soil.z);
    const color = vec3(vertexStage(mix(base, lifted, inside).mul(occlusion)));

    // Slice mm: x from the left, y up from the bottom; the field's rows go down from the top.
    const uv = vec2(
      positionLocal.x.div(area.widthMm),
      float(area.depthMm).sub(positionLocal.y).div(area.depthMm),
    );
    const wet = smoothstep(float(WET_FROM), float(SOAKED), texture(this.#wet, uv).r);
    const smooth = float(1).sub(inside.mul(WALL_SMOOTH));
    const shows = vec3(vertexStage(textureLoad(this.#looks, ivec2(id, int(1))).rgb.mul(smooth)));
    const detail = surface ? this.#scanned(surface, shows as Node<'vec3'>) : vec3(1);
    const soilColour = color.mul(detail).mul(mix(float(DRY_LIFT), float(WET_SHADE), wet));
    const top = smoothstep(
      area.depthMm - SNOW_BAND_MM,
      area.depthMm - SNOW_BAND_MM * 0.6,
      positionLocal.y,
    );
    this.colorNode = mix(soilColour, vec3(...SNOW_COLOUR), this.snow.mul(top));
    // Earth is not opaque where it is thin: the chambers glow a little, the deeper the redder.
    if (FILM)
      this.emissiveNode = vec3(0.085, 0.036, 0.01)
        .mul(vertexStage(inside))
        .mul(positionLocal.y.div(area.depthMm).mul(0.6).add(0.4)) as Node<'vec3'>;
    this.roughness = ROUGHNESS;
    this.metalness = 0;
  }

  /** Lays the scan on the soil, as much as `shows` (crumbs, grit, bumps); returns its colour. */
  #scanned(surface: SoilSurface, shows: Node<'vec3'>): Node<'vec3'> {
    const { scan, close } = surface;
    if (surface.flat) return this.#flat(surface, shows);
    // The film's earth fills the picture: only what a pixel shows is read (five reads, not fourteen).
    const from = close ? (FILM ? 'steep' : 'round') : 'front';
    const at = positionLocal as Node<'vec3'>;
    const n = normalize(normalLocal) as Node<'vec3'>;
    const crumbs = project(scan, TILE_MM.crumbs, at, n, from);
    const earth = untiled(scan, crumbs.tone, at.xy as Node<'vec2'>, TILE_MM.crumbs);
    const tone = mix(vec3(1), earth, shows.x) as Node<'vec3'>;
    // From afar the same hollows would show again and again: there the wide layer speaks.
    const own = FILM ? mix(float(1), float(FAR_RELIEF), fromAfar()) : float(1);
    this.aoNode = mix(float(1), softened(crumbs.arm), shows.x.mul(own));
    if (!close) return tone;
    const near = closeUp();
    const grit = FILM
      ? project(scan, TILE_MM.grit, at, n, 'side', near.greaterThan(0))
      : project(scan, TILE_MM.grit, at, n, 'front');
    const gritty = near.mul(shows.y);
    const bent = crumbs.normal.add(grit.normal.mul(gritty.mul(GRIT_BUMP)));
    // The slice is moved, never turned: its normals are the world's.
    this.normalNode = transformNormalToView(
      normalize(mix(normalWorldGeometry, normalize(bent), shows.z.mul(own))),
    );
    return tone.mul(mix(float(1), gritTone(grit.tone), gritty)) as Node<'vec3'>;
  }

  /** The same crumbs on earth that looks straight at the viewer: laid from the front, no grit. */
  #flat({ scan, close }: SoilSurface, shows: Node<'vec3'>): Node<'vec3'> {
    const at = positionLocal as Node<'vec3'>;
    const crumbs = project(scan, TILE_MM.crumbs, at, vec3(0, 0, 1) as Node<'vec3'>, 'front');
    const own = mix(float(1), float(FAR_RELIEF), fromAfar());
    this.aoNode = mix(float(1), softened(crumbs.arm), shows.x.mul(own));
    // As smooth as the slice it goes on from.
    if (close) {
      const bent = mix(vec3(0, 0, 1), crumbs.normal, shows.z.mul(own));
      this.normalNode = transformNormalToView(normalize(bent));
    }
    const earth = untiled(scan, crumbs.tone, at.xy as Node<'vec2'>, TILE_MM.crumbs);
    return mix(vec3(1), earth, shows.x) as Node<'vec3'>;
  }

  /** The nest's moisture, row by row from the top (M1-09). */
  setMoisture(values: Float32Array): void {
    writeMoisture(this.#wet, values);
  }

  override dispose(): void {
    this.#looks.dispose();
    this.#wet.dispose();
    super.dispose();
  }
}

/**
 * Two rows by material id: the colour, and how much of the scan shows (crumbs, grit, bumps).
 * Linear values ×255: enough steps for flat soil colours.
 */
function lookTable(looks: readonly SoilLook[]): DataTexture {
  const width = looks.length;
  const bytes = new Uint8Array(width * 2 * 4).fill(255);
  looks.forEach(({ color, crumbs, grit, bumps }, id) => {
    const rows = [color, [crumbs, grit, bumps]];
    rows.forEach((row, r) => {
      row.forEach((value, k) => {
        bytes[(r * width + id) * 4 + k] = Math.round(value * 255);
      });
    });
  });
  const table = new DataTexture(bytes, width, 2, RGBAFormat, UnsignedByteType);
  table.minFilter = NearestFilter;
  table.magFilter = NearestFilter;
  table.needsUpdate = true;
  return table;
}
