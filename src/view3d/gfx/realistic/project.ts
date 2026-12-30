import {
  abs,
  bool,
  cross,
  dFdx,
  dFdy,
  Fn,
  float,
  If,
  mat3,
  mix,
  normalize,
  positionView,
  select,
  smoothstep,
  vec2,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import type { ScanMaps } from './ScanMaps';

const BUMP = 1.15;

/**
 * How a scan is laid on a surface: `round` from all three axes (nine reads; nothing stretches),
 * `top` from above, `front` from the viewer's side (three reads, for what faces that way);
 * `steep` from the two axes the drawn face looks along the most (six reads); `side` from the first
 * of them alone (three reads), for fine grain, whose seams are not seen.
 */
export type Projection = 'round' | 'top' | 'front' | 'steep' | 'side';

export interface Projected {
  readonly color: Node<'vec3'>;
  /** The colour over the scan's mean: 1 on the average, its detail around it. */
  readonly tone: Node<'vec3'>;
  /** Occlusion, roughness, metalness. */
  readonly arm: Node<'vec3'>;
  /** The surface's normal, bent by the scan's bumps. */
  readonly normal: Node<'vec3'>;
}

/**
 * Lays `scan` on the surface at `position` (mm) with the geometry's `normal`. Where not `seen`, the
 * `steep` and `side` ones read nothing and give the scan's mean.
 */
export function project(
  scan: ScanMaps,
  tileMm: number,
  position: Node<'vec3'>,
  normal: Node<'vec3'>,
  from: Projection = 'round',
  seen: Node<'bool'> = bool(true),
): Projected {
  const p = position.div(tileMm);
  const laid = laidFrom(from, scan, p, normal, seen);
  return { ...laid, tone: laid.color.div(vec3(...scan.mean)) as Node<'vec3'> };
}

/** The wide layer: this many times the tile, turned, so the two never repeat together. */
const WIDE = 2.63;
const TURN = [Math.cos(0.65), Math.sin(0.65)] as const;
/** From this far to this far from the camera (mm) the wide layer takes over. */
const WIDE_FROM_MM = 90;
const WIDE_TO_MM = 420;
const WIDE_SHARE = [0.25, 0.7] as const;

/**
 * `tone` with the scan laid over itself once more, wider and turned: from afar, where a small
 * tile's repeats would show as a grid, mostly that one is seen.
 */
export function untiled(
  scan: ScanMaps,
  tone: Node<'vec3'>,
  at: Node<'vec2'>,
  tileMm: number,
): Node<'vec3'> {
  const [c, s] = TURN;
  const turned = vec2(at.x.mul(c).sub(at.y.mul(s)), at.x.mul(s).add(at.y.mul(c)));
  const wide = scan.color.sample(turned.div(tileMm * WIDE)).rgb.div(vec3(...scan.mean));
  const share = mix(float(WIDE_SHARE[0]), float(WIDE_SHARE[1]), fromAfar());
  return mix(tone, wide, share) as Node<'vec3'>;
}

/** 0 close to the camera, 1 where the wide layer has taken over. */
export function fromAfar(): Node<'float'> {
  return smoothstep(WIDE_FROM_MM, WIDE_TO_MM, positionView.z.negate()) as Node<'float'>;
}

/** 1 close to the camera, 0 from where a tiny tile would only show as a grid. */
export function closeUp(): Node<'float'> {
  return smoothstep(320, 110, positionView.z.negate()) as Node<'float'>;
}

/** 1 within a few steps of an ant's eye, 0 from farther. */
export function underfoot(): Node<'float'> {
  return smoothstep(55, 8, positionView.z.negate()) as Node<'float'>;
}

type Laid = Omit<Projected, 'tone'>;

function laidFrom(
  from: Projection,
  scan: ScanMaps,
  p: Node<'vec3'>,
  n: Node<'vec3'>,
  seen: Node<'bool'>,
): Laid {
  if (from === 'round') return laidRound(scan, p, n);
  if (from === 'steep' || from === 'side') return laidSteep(scan, p, n, from === 'steep', seen);
  return laidFlat(scan, p, n, from);
}

/** How much the drawn face counts against the smoothed normal in choosing the sides. */
const DRAWN_SHARE = 0.55;
/** Below this no side counts: where the second and the third side change places. */
const LEAST_FACING = 0.5774;
/** A second side weaker than this is not read at all: on even ground there is none. */
const LEAST_SHARE = 0.02;
/** How narrow the blend between two sides is. */
const SIDE_SHARPNESS = 2;

/** One of the three axes, as conditions: up, else along x, else along z. */
interface Side {
  readonly up: Node<'bool'>;
  readonly x: Node<'bool'>;
}

/**
 * Laid from the two axes the face looks along the most (six reads). The sides are chosen mostly by
 * the face as it is drawn: between a hole's even rim and its even floor the smoothed normal looks
 * up even on the steepest wall, and what is laid from above is drawn out along it. The
 * gradients are the chosen side's own, so its seams do not show as lines.
 */
function laidSteep(
  scan: ScanMaps,
  p: Node<'vec3'>,
  n: Node<'vec3'>,
  blended: boolean,
  seen: Node<'bool'>,
): Laid {
  const [dx, dy] = [dFdx(p).toVar() as Node<'vec3'>, dFdy(p).toVar() as Node<'vec3'>];
  const drawn = abs(normalize(cross(dx, dy)));
  const f = normalize(mix(abs(n), drawn, DRAWN_SHARE));
  const first: Side = { up: f.y.greaterThan(f.x.max(f.z)), x: f.x.greaterThan(f.z) };
  const second: Side = {
    up: first.up.not().and(f.y.greaterThan(f.x.min(f.z))),
    x: select(first.up, f.x.greaterThan(f.z), f.z.greaterThan(f.x)) as Node<'bool'>,
  };
  const of = (side: Side, up: Node, x: Node, z: Node) => select(side.up, up, select(side.x, x, z));
  const weightOf = (side: Side) =>
    (of(side, f.y, f.x, f.z) as Node<'float'>).sub(LEAST_FACING).max(0).pow(SIDE_SHARPNESS);
  /** Its columns: colour, arm, bump. */
  const layer = (side: Side): Node<'mat3'> => {
    const pick = (v: Node<'vec3'>) => of(side, v.xz, v.zy, v.xy) as Node<'vec2'>;
    const [at, gx, gy] = [pick(p), pick(dx), pick(dy)];
    const read = (map: ScanMaps['color']) => map.sample(at).grad(gx, gy);
    const b = read(scan.normal).xy.mul(2).sub(1).mul(BUMP);
    const bump = of(side, vec3(b.x, 0, b.y), vec3(0, b.y, b.x), vec3(b.x, b.y, 0)) as Node<'vec3'>;
    return mat3(read(scan.color).rgb, read(scan.arm).rgb, bump) as unknown as Node<'mat3'>;
  };
  const laid = Fn(() => {
    // Worked out before the branches: the graphics card allows no derivatives inside them.
    const [one, two] = [weightOf(first).toVar(), weightOf(second).toVar()];
    const out = mat3(vec3(...scan.mean), vec3(1), vec3(0)).toVar();
    If(seen, () => {
      out.assign(layer(first));
      if (!blended) return;
      const share = two.div(one.add(two));
      If(share.greaterThan(LEAST_SHARE), () => {
        out.assign(out.mul(float(1).sub(share)).add(layer(second).mul(share)));
      });
    });
    return out;
  })().toVar();
  // The types know no `element` of a matrix.
  const columns = laid as unknown as { element(k: number): Node<'vec3'> };
  const column = (k: number) => columns.element(k);
  return {
    color: column(0),
    arm: column(1),
    normal: normalize(n.add(column(2))) as Node<'vec3'>,
  };
}

function bumpAt(scan: ScanMaps, at: Node<'vec2'>): Node<'vec3'> {
  return scan.normal
    .sample(at)
    .xyz.mul(2)
    .sub(1)
    .mul(vec3(BUMP, BUMP, 1)) as Node<'vec3'>;
}

function laidRound(scan: ScanMaps, p: Node<'vec3'>, n: Node<'vec3'>): Laid {
  const sharp = abs(n).pow(vec3(5));
  const w = sharp.div(sharp.x.add(sharp.y).add(sharp.z));
  const [ux, uy, uz] = [p.zy, p.xz, p.xy];
  const blend = (map: ScanMaps['color']): Node<'vec3'> =>
    map
      .sample(ux)
      .rgb.mul(w.x)
      .add(map.sample(uy).rgb.mul(w.y))
      .add(map.sample(uz).rgb.mul(w.z)) as Node<'vec3'>;
  const [bx, by, bz] = [bumpAt(scan, ux), bumpAt(scan, uy), bumpAt(scan, uz)];
  // Whiteout blending: each projection's bumps are added onto the geometry's own slope.
  const nx = vec3(bx.z.mul(n.x), bx.y.add(n.y), bx.x.add(n.z));
  const ny = vec3(by.x.add(n.x), by.z.mul(n.y), by.y.add(n.z));
  const nz = vec3(bz.x.add(n.x), bz.y.add(n.y), bz.z.mul(n.z));
  const normal = normalize(nx.mul(w.x).add(ny.mul(w.y)).add(nz.mul(w.z)));
  return { color: blend(scan.color), arm: blend(scan.arm), normal: normal as Node<'vec3'> };
}

function laidFlat(scan: ScanMaps, p: Node<'vec3'>, n: Node<'vec3'>, from: 'top' | 'front'): Laid {
  const at = from === 'top' ? p.xz : p.xy;
  const b = bumpAt(scan, at);
  const bent =
    from === 'top'
      ? vec3(b.x.add(n.x), b.z.mul(n.y), b.y.add(n.z))
      : vec3(b.x.add(n.x), b.y.add(n.y), b.z.mul(n.z));
  return {
    color: scan.color.sample(at).rgb as Node<'vec3'>,
    arm: scan.arm.sample(at).rgb as Node<'vec3'>,
    normal: normalize(bent) as Node<'vec3'>,
  };
}
