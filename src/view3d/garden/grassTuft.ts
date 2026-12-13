/** One grass tuft as non-indexed triangles, base at the origin, in millimetres. */
export interface GrassTuftMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** 0 at the blade's base, 1 at its tip: colour gradient and wind weight. */
  readonly bladeT: Float32Array;
}

/** Nominal tuft height; each instance scales it. */
export const GRASS_TUFT_HEIGHT_MM = 34;
export const GRASS_TRIANGLES_PER_BLADE = 3;

const BASE_WIDTH_MM = 2.6;
const MID = 0.55;

/**
 * A stylised low-poly tuft (docs/ASSETS.md): `blades` blades leaning outwards, each a tapered
 * two-segment strip of three triangles. The normals lean up, so the tuft is lit like a soft
 * mass rather than like thin cards. Deterministic: the same call gives the same tuft.
 */
export function buildGrassTuft(blades = 7): GrassTuftMesh {
  const vertices = blades * GRASS_TRIANGLES_PER_BLADE * 3;
  const positions = new Float32Array(vertices * 3);
  const normals = new Float32Array(vertices * 3);
  const bladeT = new Float32Array(vertices);
  let v = 0;

  for (let k = 0; k < blades; k++) {
    const angle = (k / blades) * Math.PI * 2 + (hash01(k * 3.1) - 0.5) * 0.9;
    const ox = Math.cos(angle);
    const oz = Math.sin(angle);
    const baseRadius = 0.8 + 1.6 * hash01(k * 5.7 + 1);
    const lean = 0.18 + 0.4 * hash01(k * 2.3 + 2);
    const height = GRASS_TUFT_HEIGHT_MM * (0.7 + 0.3 * hash01(k * 7.9 + 3));
    // The blade's width runs along the tangent of the tuft.
    const tx = -oz;
    const tz = ox;
    const nx = ox * 0.45;
    const ny = 0.89;
    const nz = oz * 0.45;

    const point = (s: number, side: number): [number, number, number] => {
      const outward = baseRadius + Math.sin(lean) * height * s ** 1.6;
      const width = BASE_WIDTH_MM * (1 - s) ** 0.8 * side * 0.5;
      return [ox * outward + tx * width, Math.cos(lean) * height * s, oz * outward + tz * width];
    };
    const corners: readonly (readonly [number, number])[] = [
      [0, -1],
      [0, 1],
      [MID, 1],
      [0, -1],
      [MID, 1],
      [MID, -1],
      [MID, -1],
      [MID, 1],
      [1, 0],
    ];
    for (const [s, side] of corners) {
      const [x, y, z] = point(s, side);
      positions[v * 3] = x;
      positions[v * 3 + 1] = y;
      positions[v * 3 + 2] = z;
      normals[v * 3] = nx;
      normals[v * 3 + 1] = ny;
      normals[v * 3 + 2] = nz;
      bladeT[v] = s;
      v++;
    }
  }
  return { positions, normals, bladeT };
}

function hash01(value: number): number {
  const s = Math.sin(value * 12.9898 + 78.233) * 43_758.5453;
  return s - Math.floor(s);
}
