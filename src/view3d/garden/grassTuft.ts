import { FILM } from '../gfx/filmLook';

/** One grass tuft as non-indexed triangles, base at the origin, in millimetres. */
export interface GrassTuftMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** 0 at the blade's base, 1 at its tip: colour gradient and wind weight. */
  readonly bladeT: Float32Array;
  /** Across the blade: −1 its left edge, 1 its right one, 0 its tip: the ribs. */
  readonly bladeU: Float32Array;
}

/** Nominal tuft height; each instance scales it. */
export const GRASS_TUFT_HEIGHT_MM = 34;

const BASE_WIDTH_MM = FILM ? 1.75 : 2.3;
/** How far the blade's two halves turn away from each other: it is folded along its vein. */
const FOLD = 0.34;

/** Its foot is this far below the ground (mm), so no cut end shows… */
const SINK_MM = 2.2;
/** …and as wide as this share: a blade comes out of a narrow sheath. */
const SHEATH = 0.5;

/** A tuft at an ant's side, near, and far away. */
export interface GrassTufts {
  readonly close: GrassTuftMesh;
  readonly near: GrassTuftMesh;
  readonly far: GrassTuftMesh;
}

export function grassTufts(): GrassTufts {
  return {
    close: buildGrassTuft(9, 'close'),
    near: buildGrassTuft(9, 'near'),
    far: buildGrassTuft(6, 'far'),
  };
}

/** Where a blade is jointed, from its base (0) to its tip (1). */
const JOINTS = {
  close: [0, 0.07, 0.2, 0.36, 0.52, 0.68, 0.84, 1],
  near: [0, 0.34, 0.68, 1],
  far: [0, 0.58, 1],
} as const;
export type TuftDetail = keyof typeof JOINTS;

/** Triangles of a blade: two between its joints, one at its tip. */
export function trianglesPerBlade(detail: TuftDetail): number {
  return (JOINTS[detail].length - 2) * 2 + 1;
}

/**
 * A tuft of `blades` leaning outwards (docs/ASSETS.md, MR-04), each a tapered strip arching over
 * at its tip, some bent low. The normals lean up, so the tuft is lit like a soft mass rather than
 * like thin cards, and part along the vein. Deterministic: the same call gives the same tuft; the
 * details differ in their joints only.
 */
export function buildGrassTuft(blades = 7, detail: TuftDetail = 'near'): GrassTuftMesh {
  const out: Vertices = { positions: [], normals: [], bladeT: [], bladeU: [] };
  for (let k = 0; k < blades; k++) addBlade(out, bladeOf(k, blades), JOINTS[detail]);
  return {
    positions: Float32Array.from(out.positions),
    normals: Float32Array.from(out.normals),
    bladeT: Float32Array.from(out.bladeT),
    bladeU: Float32Array.from(out.bladeU),
  };
}

interface Vertices {
  readonly positions: number[];
  readonly normals: number[];
  readonly bladeT: number[];
  readonly bladeU: number[];
}

interface Blade {
  readonly angle: number;
  readonly foot: number;
  readonly height: number;
  /** How far out its tip hangs, and how much lower than its length that leaves it (shares). */
  readonly reach: number;
  readonly sag: number;
  readonly width: number;
}

function bladeOf(k: number, blades: number): Blade {
  const bent = hash01(k * 2.3 + 2);
  return {
    angle: (k / blades) * Math.PI * 2 + (hash01(k * 3.1) - 0.5) * 1.3,
    foot: 0.5 + 1.9 * hash01(k * 5.7 + 1),
    height:
      GRASS_TUFT_HEIGHT_MM *
      (FILM ? 0.45 + 0.85 * hash01(k * 7.9 + 3) : 0.62 + 0.38 * hash01(k * 7.9 + 3)),
    reach: (FILM ? 0.2 : 0.16) + 0.62 * bent * bent,
    sag: 0.04 + 0.34 * bent * bent,
    width: BASE_WIDTH_MM * (0.75 + 0.45 * hash01(k * 4.3 + 5)),
  };
}

function addBlade(out: Vertices, blade: Blade, joints: readonly number[]): void {
  const last = joints.length - 2;
  for (let i = 0; i <= last; i++) {
    const [low, high] = [joints[i] ?? 0, joints[i + 1] ?? 1];
    if (i === last) {
      for (const [t, u] of [
        [low, -1],
        [low, 1],
        [1, 0],
      ] as const)
        addVertex(out, blade, t, u);
      continue;
    }
    const corners = [
      [low, -1],
      [low, 1],
      [high, 1],
      [low, -1],
      [high, 1],
      [high, -1],
    ] as const;
    for (const [t, u] of corners) addVertex(out, blade, t, u);
  }
}

function addVertex(out: Vertices, blade: Blade, t: number, u: number): void {
  const [ox, oz] = [Math.cos(blade.angle), Math.sin(blade.angle)];
  const outward = blade.foot + blade.reach * blade.height * t ** 1.9;
  const sheath = SHEATH + (1 - SHEATH) * Math.min(1, t / 0.22);
  const half = (blade.width / 2) * sheath * (1 - t ** 1.9) * u;
  const up = blade.height * (t - blade.sag * t ** 2.6) - SINK_MM * Math.max(0, 1 - t / 0.07);
  out.positions.push(ox * outward - oz * half, up, oz * outward + ox * half);
  // Up, a little outward, and away from the vein.
  const [nx, ny, nz] = [ox * 0.45 - oz * FOLD * u, 0.89, oz * 0.45 + ox * FOLD * u];
  const size = Math.hypot(nx, ny, nz);
  out.normals.push(nx / size, ny / size, nz / size);
  out.bladeT.push(t);
  out.bladeU.push(u);
}

function hash01(value: number): number {
  const s = Math.sin(value * 12.9898 + 78.233) * 43_758.5453;
  return s - Math.floor(s);
}
