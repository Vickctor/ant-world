/**
 * Tileable value noise (fractal sum of octaves) as 8-bit luminance: the soil grain and the
 * glass smudge mask. Deterministic: the same seed always gives the same texture.
 */
export function tileableNoise(
  size: number,
  seed: number,
  octaves: number,
  baseCells: number,
): Uint8Array {
  const out = new Uint8Array(size * size);
  const sum = new Float32Array(size * size);
  let amplitude = 1;
  let total = 0;
  for (let octave = 0; octave < octaves; octave++) {
    const cells = baseCells << octave;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        sum[y * size + x] =
          (sum[y * size + x] ?? 0) +
          amplitude * valueNoise((x / size) * cells, (y / size) * cells, cells, seed + octave);
      }
    }
    total += amplitude;
    amplitude *= 0.5;
  }
  for (let i = 0; i < out.length; i++) {
    out[i] = Math.round(((sum[i] ?? 0) / total) * 255);
  }
  return out;
}

/** Smoothly interpolated lattice noise in [0, 1], periodic with `period` cells. */
function valueNoise(x: number, y: number, period: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const corner = (cx: number, cy: number): number =>
    hash(((cx % period) + period) % period, ((cy % period) + period) % period, seed);
  const top = corner(x0, y0) + (corner(x0 + 1, y0) - corner(x0, y0)) * sx;
  const bottom = corner(x0, y0 + 1) + (corner(x0 + 1, y0 + 1) - corner(x0, y0 + 1)) * sx;
  return top + (bottom - top) * sy;
}

function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(seed, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4_294_967_295;
}
