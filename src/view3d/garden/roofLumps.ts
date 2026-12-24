import { copyHash } from '../assets/bakeCopies';
import type { HeightAt } from '../picking/GroundPicker';

/** The arch over a trail (mm): half its width, its height, between its ribs and their lumps. */
const ARCH = { halfMm: 4.2, heightMm: 4.6, everyMm: 2.1, lumps: 7 } as const;
/** The roof begins this far from the entrance (mm): not on the hole. */
const HOLE_MM = 9;
/** Openings in it, so the ants under it are seen: this share of the lumps is left out. */
const GAPS = 0.22;

/**
 * The lumps of the roof over a trail (M8-02), from the entrance on, as far as `share` of its
 * length: ribs of a low arch across the line, on the ground's own height. Flat x, y, z (mm).
 */
export function roofLumps(points: readonly number[], share: number, heightAt: HeightAt): number[] {
  const lumps: number[] = [];
  let total = 0;
  for (let k = 2; k < points.length; k += 2) total += legOf(points, k);
  const end = total * Math.min(1, share);
  let reached = 0;
  let next = HOLE_MM;
  for (let k = 2; k < points.length; k += 2) {
    const leg = legOf(points, k);
    for (; next <= Math.min(end, reached + leg); next += ARCH.everyMm) {
      rib(lumps, points, k, (next - reached) / Math.max(leg, 1e-6), heightAt);
    }
    reached += leg;
  }
  return lumps;
}

const legOf = (points: readonly number[], k: number) =>
  Math.hypot((points[k] ?? 0) - (points[k - 2] ?? 0), (points[k + 1] ?? 0) - (points[k - 1] ?? 0));

/** One rib across leg `k` of the line, `part` of the way along it. */
function rib(
  lumps: number[],
  points: readonly number[],
  k: number,
  part: number,
  heightAt: HeightAt,
): void {
  const [ax = 0, az = 0, bx = 0, bz = 0] = points.slice(k - 2, k + 2);
  const leg = Math.max(1e-6, Math.hypot(bx - ax, bz - az));
  const [sideX, sideZ] = [-(bz - az) / leg, (bx - ax) / leg];
  const x = ax + (bx - ax) * part;
  const z = az + (bz - az) * part;
  for (let n = 0; n < ARCH.lumps; n++) {
    const seed = lumps.length + n;
    if (copyHash(seed, 7) < GAPS) continue;
    const angle = (Math.PI * (n + 0.5 * (copyHash(seed, 8) - 0.5))) / (ARCH.lumps - 1);
    const off = Math.cos(angle) * ARCH.halfMm;
    const [px, pz] = [x + sideX * off, z + sideZ * off];
    lumps.push(px, heightAt(px, pz) + Math.max(0, Math.sin(angle)) * ARCH.heightMm, pz);
  }
}
