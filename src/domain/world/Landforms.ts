/** A round hill (positive) or hollow (negative), level at its rim. */
export interface GroundBump {
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
  readonly heightMm: number;
}

/** A rain-washed ditch along a line, with walls of crumbling soil and a level floor. */
export interface Gully {
  /** x, z, x, z … (mm), from its shallow head to its deep end. */
  readonly points: readonly number[];
  /** Half its floor's width, and how wide each wall is (mm). */
  readonly floorMm: number;
  readonly wallMm: number;
  readonly depthMm: { readonly head: number; readonly end: number };
}

/** The clearing's real relief (M9-01c, ADR-0125), by hand: the same in every game. */
export interface LandformsBlueprint {
  readonly bumps: readonly GroundBump[];
  readonly gullies: readonly Gully[];
}

/** How far the walls wander in and out (mm), and how quickly along the ditch (rad/mm). */
const CRUMBLE = { mm: 3.2, perMm: 0.11 } as const;

/** What the landforms add to the ground's height at (x, z) (mm). */
export function landformHeight(land: LandformsBlueprint, x: number, z: number): number {
  let height = 0;
  for (const bump of land.bumps) height += bumpHeight(bump, x, z);
  for (const gully of land.gullies) height -= gullyDepth(gully, x, z);
  return height;
}

/** How deep a ditch is here against its deepest, 0 … 1: no grass grows in it. */
export function gullyShare(land: LandformsBlueprint, x: number, z: number): number {
  let share = 0;
  for (const gully of land.gullies) {
    share = Math.max(share, gullyDepth(gully, x, z) / gully.depthMm.end);
  }
  return share;
}

function bumpHeight(
  { x: cx, z: cz, radiusMm, heightMm }: GroundBump,
  x: number,
  z: number,
): number {
  const dx = (x - cx) / radiusMm;
  const dz = (z - cz) / radiusMm;
  const far = dx * dx + dz * dz;
  return far >= 1 ? 0 : heightMm * (1 - far) * (1 - far);
}

function gullyDepth({ points, floorMm, wallMm, depthMm }: Gully, x: number, z: number): number {
  const reach = floorMm + wallMm + CRUMBLE.mm;
  const last = points.length / 2 - 1;
  let nearest = Number.POSITIVE_INFINITY;
  let along = 0;
  for (let k = 0; k < last; k++) {
    const ax = points[k * 2] ?? 0;
    const az = points[k * 2 + 1] ?? 0;
    const bx = (points[k * 2 + 2] ?? 0) - ax;
    const bz = (points[k * 2 + 3] ?? 0) - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz)));
    const far = Math.hypot(x - ax - bx * t, z - az - bz * t);
    if (far >= nearest) continue;
    nearest = far;
    along = (k + t) / last;
  }
  if (nearest >= reach) return 0;
  const crumbled = nearest + CRUMBLE.mm * Math.sin(x * CRUMBLE.perMm) * Math.sin(z * CRUMBLE.perMm);
  const wall = 1 - smooth((crumbled - floorMm) / wallMm);
  const deep = depthMm.head + (depthMm.end - depthMm.head) * along;
  // It begins without a step, and its floor levels out into the hollow at its end.
  return (
    wall *
    deep *
    smooth(along * 6) *
    smooth((1 - along) * 4) *
    smooth((reach - nearest) / CRUMBLE.mm)
  );
}

function smooth(value: number): number {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}
