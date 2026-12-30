import {
  float,
  mix,
  mx_noise_float,
  normalize,
  normalWorldGeometry,
  positionView,
  positionWorld,
  smoothstep,
  texture,
  transformNormalToView,
  vec2,
  vec3,
  vertexColor,
} from 'three/tsl';
import { type DataTexture, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { FILM as FILMED } from '../filmLook';
import type { GroundVeil } from '../GardenVeil';
import { createMoistureTexture, writeMoisture } from '../moistureTexture';
import { closeUp, project, underfoot, untiled } from '../realistic/project';
import type { ScanMaps } from '../realistic/ScanMaps';
import type { SeasonLook } from '../SeasonLook';

/** Ambient occlusion never darkens below this. */
const MIN_OCCLUSION = 0.55;
/** Ground this moist starts to look wet, and this moist looks soaked (M1-09). */
const WET_FROM = 0.45;
const SOAKED = 0.9;
/** Soaked ground is this much darker, and this smooth. */
const WET_SHADE = 0.6;
const WET_ROUGHNESS = 0.45;
const DRY_ROUGHNESS = 0.95;
/** Soaked ground holds a film of water in its hollows: this smooth, in spots this fine (per mm). */
const FILM = { roughness: 0.12, perMm: 0.06, from: 0.12, to: 0.42, flat: 0.8 } as const;
/** The scans repeat after this much ground (mm). */
const TILE_MM = {
  soil: FILMED ? 62 : 34,
  stony: 120,
  grit: FILMED ? 17 : 9.5,
  dust: 2.7,
  far: 260,
} as const;
/** The stony forest floor lies in patches over the soil, at most this much of it. */
const STONY = {
  from: FILMED ? 0.3 : 0.42,
  to: 0.72,
  share: FILMED ? 0.9 : 0.75,
  perMm: 0.025,
} as const;
/** The scan's shadows between the crumbs, softened: the ants must stand out. */
/** From here to there (mm from the camera) the near ground turns into the far one. */
const FAR_MM = { from: 700, to: 1_700 } as const;
const SCAN_OCCLUSION = FILMED ? 0.22 : 0.35;
const GRIT_BUMP = FILMED ? 0.35 : 0.6;
const DUST_BUMP = 0.8;
/** The film's soil keeps its grain on the entrance's walls, for two thirds of the reads. */
const CLOSE_SIDE = FILMED ? 'steep' : 'round';
/** How much a face must look upwards for what is laid on it from above. */
const LEVEL = { from: FILMED ? 0.93 : 0.8, to: FILMED ? 0.99 : 0.97 } as const;

/** Where the ground's moisture field lies (mm): a square from (−half, −half). */
export interface GroundWetArea {
  readonly halfMm: number;
  readonly cols: number;
  readonly rows: number;
  /** The moisture of a new garden. */
  readonly start: number;
}

/**
 * How closely the ground is drawn: `near` with stones, crumbs and bumps from all sides; `plain`
 * the same soil from above only (the low tier); `far` for what is never seen from close by;
 * `beyond` the far ground with the soil's crumbs at an ant's feet, who may walk there (M9-04).
 */
export type GroundDetail = 'near' | 'plain' | 'far' | 'beyond';

export interface GroundSurface {
  readonly soil: ScanMaps;
  readonly forest: ScanMaps;
  readonly detail: GroundDetail;
}

interface GroundLook {
  readonly tone: Node<'vec3'>;
  /** Null: only the vertices'. */
  readonly occlusion: Node<'float'> | null;
  readonly roughness: Node<'float'>;
  /** World space; null: the geometry's own. */
  readonly normal: Node<'vec3'> | null;
}

/**
 * The garden ground (docs/ASSETS.md "Kert, talaj, fények"): vertex colour (ground colour,
 * occlusion in alpha) times the detail of the scanned soils (MR-02), which bend its normals.
 * Wet ground (the moisture field, M1-09) is darker and smoother; where no ant walked lately
 * `veil` pales it (MS-04); `look` gives it the season's frost and snow (M4-01b). Lit, receives
 * shadows. Without a `surface` it is plain colour (the measuring scene).
 */
export class GroundMaterial extends MeshStandardNodeMaterial {
  readonly #wet: DataTexture;

  constructor(
    area: GroundWetArea,
    veil: GroundVeil | null = null,
    look: SeasonLook | null = null,
    surface: GroundSurface | null = null,
  ) {
    super();
    this.#wet = createMoistureTexture(area.cols, area.rows, area.start);
    const color = vertexColor();
    const occlusion = mix(float(MIN_OCCLUSION), float(1), color.a);
    const uv = vec2(positionWorld.x, positionWorld.z)
      .add(area.halfMm)
      .div(2 * area.halfMm);
    const wet = smoothstep(float(WET_FROM), float(SOAKED), texture(this.#wet, uv).r);
    const scanned = surface ? groundLook(surface) : null;
    // The season turns the ground's own greens; the scan only adds its detail on top.
    const own = look ? look.plants(color.rgb as Node<'vec3'>) : (color.rgb as Node<'vec3'>);
    const soil = (
      scanned
        ? own.mul(
            FILMED
              ? (scanned.tone.max(0).pow(mix(float(1.3), float(0.95), closeUp())) as Node<'vec3'>)
              : scanned.tone,
          )
        : own
    )
      .mul(occlusion)
      .mul(mix(float(1), float(WET_SHADE), wet)) as Node<'vec3'>;
    const glint = FILMED ? (sparkle().toVar() as Node<'float'>) : float(0);
    const bright = soil.add(vec3(0.5, 0.46, 0.38).mul(glint)) as Node<'vec3'>;
    const ground = look ? look.cover(bright, normalWorldGeometry.y.clamp(0, 1)) : bright;
    this.colorNode = veil ? veil.over(ground, positionWorld.x, positionWorld.z) : ground;
    const dry = scanned?.roughness ?? float(DRY_ROUGHNESS);
    const damp = mix(mix(dry, float(0.18), glint), float(WET_ROUGHNESS), wet);
    if (scanned?.occlusion) this.aoNode = scanned.occlusion;
    if (!scanned?.normal) {
      this.roughnessNode = damp;
    } else {
      const spots = mx_noise_float(vec3(positionWorld.x, 7, positionWorld.z).mul(FILM.perMm));
      const film = smoothstep(FILM.from, FILM.to, spots).mul(smoothstep(0.6, 1, wet));
      this.roughnessNode = mix(damp, float(FILM.roughness), film);
      const level = mix(scanned.normal, normalWorldGeometry, film.mul(FILM.flat));
      this.normalNode = transformNormalToView(normalize(level) as Node<'vec3'>);
    }
    this.metalness = 0;
  }

  /** The ground's moisture, row by row (M1-09). */
  setMoisture(values: Float32Array): void {
    writeMoisture(this.#wet, values);
  }

  override dispose(): void {
    this.#wet.dispose();
    super.dispose();
  }
}

/** Grains of quartz: one in a few hundred, bright and glassy, seen from close by. */
function sparkle(): Node<'float'> {
  const grain = mx_noise_float(vec3(positionWorld.x, 3, positionWorld.z).mul(3.4));
  return smoothstep(0.7, 0.76, grain).mul(0.6).mul(closeUp()) as Node<'float'>;
}

function groundLook({ soil, forest, detail }: GroundSurface): GroundLook {
  const up = normalWorldGeometry as Node<'vec3'>;
  if (detail === 'far' || detail === 'beyond') {
    const floor = project(forest, TILE_MM.far, positionWorld, up, 'top');
    const roughness = floor.arm.y as Node<'float'>;
    const fine = detail === 'beyond' ? crumbsAtFeet(soil, up) : float(1);
    const tone = floor.tone.mul(fine) as Node<'vec3'>;
    return { tone, occlusion: softened(floor.arm), roughness, normal: null };
  }
  const near = detail === 'near';
  const far = project(forest, TILE_MM.far, positionWorld, up, 'top');
  const away = smoothstep(FAR_MM.from, FAR_MM.to, positionView.z.negate());
  const crumbs = project(soil, TILE_MM.soil, positionWorld, up, near ? CLOSE_SIDE : 'top');
  // Two reads of colour: most of the screen is ground, and the low tier's GPU is slow (ADR-0151).
  if (!near) {
    return {
      tone: mix(crumbs.tone, far.tone, away) as Node<'vec3'>,
      occlusion: null,
      roughness: float(DRY_ROUGHNESS),
      normal: null,
    };
  }
  const stony = project(forest, TILE_MM.stony, positionWorld, up, 'top');
  const fineSide = FILMED ? 'side' : 'top';
  // The film's fine layers are read only from as near as they are seen.
  const grit = project(soil, TILE_MM.grit, positionWorld, up, fineSide, closeUp().greaterThan(0));
  const patches = mx_noise_float(vec3(positionWorld.x, 0, positionWorld.z).mul(STONY.perMm))
    .mul(0.5)
    .add(0.5);
  // What is laid from above would stretch on the mound's and the hole's slopes.
  const level = smoothstep(LEVEL.from, LEVEL.to, up.y);
  const share = smoothstep(STONY.from, STONY.to, patches).mul(STONY.share).mul(level);
  // The finest grains, only where an ant's eye is a few steps away (M9-01b).
  const dust = project(soil, TILE_MM.dust, positionWorld, up, fineSide, underfoot().greaterThan(0));
  const fineOn = FILMED ? float(1) : level;
  const gritty = closeUp().mul(fineOn);
  const dusty = underfoot().mul(fineOn);
  const bumps = mix(crumbs.normal, stony.normal, share)
    .add(grit.normal.mul(gritty.mul(GRIT_BUMP)))
    .add(dust.normal.mul(dusty.mul(DUST_BUMP)));
  const wide = untiled(soil, crumbs.tone, positionWorld.xz as Node<'vec2'>, TILE_MM.soil);
  const earth = mix(crumbs.tone, wide, level);
  return {
    tone: mix(
      mix(earth, stony.tone, share)
        .mul(mix(float(1), gritTone(grit.tone), gritty))
        .mul(mix(float(1), gritTone(dust.tone), dusty)),
      far.tone,
      away,
    ) as Node<'vec3'>,
    occlusion: softened(mix(crumbs.arm, stony.arm, share) as Node<'vec3'>),
    roughness: mix(crumbs.arm.y, stony.arm.y, share) as Node<'float'>,
    normal: normalize(bumps) as Node<'vec3'>,
  };
}

/** The soil's crumbs and dust over the wide far floor, the finer the nearer: tones alone. */
function crumbsAtFeet(soil: ScanMaps, up: Node<'vec3'>): Node<'float'> {
  const toneAt = (tileMm: number, share: Node<'float'>) =>
    mix(float(1), gritTone(project(soil, tileMm, positionWorld, up, 'top').tone), share);
  const near = closeUp();
  return toneAt(TILE_MM.soil, near)
    .mul(toneAt(TILE_MM.grit, near))
    .mul(toneAt(TILE_MM.dust, underfoot())) as Node<'float'>;
}

/** The tiny repeat of the soil: it keeps the ground sharp when the camera is at an ant's side. */
export function gritTone(tone: Node<'vec3'>): Node<'float'> {
  return tone.g.mul(0.55).add(0.45).clamp(0.55, 1.6) as Node<'float'>;
}

/** The scan's own occlusion, lifted so it does not darken the ground under the ants. */
export function softened(arm: Node<'vec3'>): Node<'float'> {
  return arm.x.add(SCAN_OCCLUSION).min(1) as Node<'float'>;
}
