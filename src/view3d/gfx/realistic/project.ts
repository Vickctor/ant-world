import { abs, float, mix, normalize, positionView, smoothstep, vec2, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import type { ScanMaps } from './ScanMaps';

const BUMP = 1.15;

/**
 * How a scan is laid on a surface: `round` from all three axes (nine reads; nothing stretches),
 * `top` from above, `front` from the viewer's side (three reads, for what faces that way).
 */
export type Projection = 'round' | 'top' | 'front';

export interface Projected {
  readonly color: Node<'vec3'>;
  /** The colour over the scan's mean: 1 on the average, its detail around it. */
  readonly tone: Node<'vec3'>;
  /** Occlusion, roughness, metalness. */
  readonly arm: Node<'vec3'>;
  /** The surface's normal, bent by the scan's bumps. */
  readonly normal: Node<'vec3'>;
}

/** Lays `scan` on the surface at `position` (mm) with the geometry's `normal`. */
export function project(
  scan: ScanMaps,
  tileMm: number,
  position: Node<'vec3'>,
  normal: Node<'vec3'>,
  from: Projection = 'round',
): Projected {
  const p = position.div(tileMm);
  const laid = from === 'round' ? laidRound(scan, p, normal) : laidFlat(scan, p, normal, from);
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
  const far = smoothstep(WIDE_FROM_MM, WIDE_TO_MM, positionView.z.negate());
  return mix(tone, wide, mix(float(WIDE_SHARE[0]), float(WIDE_SHARE[1]), far)) as Node<'vec3'>;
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
