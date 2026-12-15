import { writeQuaternionFromBasis } from '../core/basisQuaternion';

/**
 * An ant's position (mm) and orientation quaternion into `out[offset..offset+6]`, from its
 * position, up and forward vectors at `o` of their arrays (`Locomotion`): forward is made square
 * to up, and the body's columns are left = up × forward, up and forward.
 */
export function writeAntPose(
  out: Float32Array,
  offset: number,
  pos: Float32Array,
  up: Float32Array,
  forward: Float32Array,
  o: number,
): void {
  out[offset] = pos[o] ?? 0;
  out[offset + 1] = pos[o + 1] ?? 0;
  out[offset + 2] = pos[o + 2] ?? 0;
  const ux = up[o] ?? 0;
  const uy = up[o + 1] ?? 1;
  const uz = up[o + 2] ?? 0;
  let fx = forward[o] ?? 1;
  let fy = forward[o + 1] ?? 0;
  let fz = forward[o + 2] ?? 0;
  const along = fx * ux + fy * uy + fz * uz;
  fx -= along * ux;
  fy -= along * uy;
  fz -= along * uz;
  const length = Math.hypot(fx, fy, fz) || 1;
  fx /= length;
  fy /= length;
  fz /= length;
  const lx = uy * fz - uz * fy;
  const ly = uz * fx - ux * fz;
  const lz = ux * fy - uy * fx;
  writeQuaternionFromBasis(out, offset + 3, lx, ly, lz, ux, uy, uz, fx, fy, fz);
}
