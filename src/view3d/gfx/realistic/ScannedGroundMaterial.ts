import {
  abs,
  float,
  mix,
  mx_noise_float,
  normalize,
  normalWorldGeometry,
  positionWorld,
  smoothstep,
  texture,
  transformNormalToView,
  vec3,
} from 'three/tsl';
import { MeshStandardNodeMaterial, type Node, type Texture } from 'three/webgpu';
import type { GroundScan } from './ScanTextures';

/** The scan repeats after this many mm. */
const TILE_MM = { litter: 120, crumbs: 34, nest: 52, grit: 9.5 } as const;
const BUMP = 1.15;
/** Loam dug out of the nest, over the dark scan. */
const DUG_SOIL = vec3(2.55, 2.5, 2.4);

interface Projected {
  readonly color: Node<'vec3'>;
  readonly arm: Node<'vec3'>;
  readonly normal: Node<'vec3'>;
}

/** Projects a scan from the three axes (world mm) and bends the world normal by its bumps. */
function project(scan: GroundScan, tileMm: number): Projected {
  const n = normalWorldGeometry;
  const sharp = abs(n).pow(vec3(5));
  const w = sharp.div(sharp.x.add(sharp.y).add(sharp.z));
  const p = positionWorld.div(tileMm);
  const [ux, uy, uz] = [p.zy, p.xz, p.xy];
  const blend = (map: Texture): Node<'vec3'> =>
    texture(map, ux)
      .rgb.mul(w.x)
      .add(texture(map, uy).rgb.mul(w.y))
      .add(texture(map, uz).rgb.mul(w.z)) as Node<'vec3'>;
  const bump = (at: Node<'vec2'>): Node<'vec3'> =>
    texture(scan.normal, at)
      .xyz.mul(2)
      .sub(1)
      .mul(vec3(BUMP, BUMP, 1)) as Node<'vec3'>;
  const [bx, by, bz] = [bump(ux), bump(uy), bump(uz)];
  // Whiteout blending: each projection's bumps are added onto the geometry's own slope.
  const nx = vec3(bx.z.mul(n.x), bx.y.add(n.y), bx.x.add(n.z));
  const ny = vec3(by.x.add(n.x), by.z.mul(n.y), by.y.add(n.z));
  const nz = vec3(bz.x.add(n.x), bz.y.add(n.y), bz.z.mul(n.z));
  const normal = normalize(nx.mul(w.x).add(ny.mul(w.y)).add(nz.mul(w.z)));
  return { color: blend(scan.color), arm: blend(scan.arm), normal: normal as Node<'vec3'> };
}

/** The scan once more, tiny: keeps the soil sharp when the camera is at an ant's side. */
function gritty(grit: Projected): Node<'float'> {
  return grit.color.g.mul(5.5).add(0.45).clamp(0.55, 1.6) as Node<'float'>;
}

/** The garden's floor: a scanned forest soil, drier and paler on the nest's mound. */
export class ScannedGardenMaterial extends MeshStandardNodeMaterial {
  /** `stony` lies in patches over the fine `soil`, which holds its detail at macro range. */
  constructor(stony: GroundScan, soil: GroundScan) {
    super();
    const coarse = project(stony, TILE_MM.litter);
    const fine = project(soil, TILE_MM.crumbs);
    const patches = mx_noise_float(positionWorld.mul(0.025)).mul(0.5).add(0.5);
    const mound = smoothstep(40, 16, positionWorld.xz.length());
    const share = smoothstep(0.42, 0.72, patches.sub(mound)).mul(0.75);
    const humus = fine.color
      .mul(vec3(1.75, 1.72, 1.66))
      .mul(mix(float(0.75), float(1.15), patches));
    const fresh = fine.color.mul(DUG_SOIL);
    const crumbs = mix(humus, fresh, mound.mul(0.8));
    const grit = project(soil, TILE_MM.grit);
    this.colorNode = mix(crumbs, coarse.color.mul(vec3(0.92, 0.8, 0.66)), share).mul(gritty(grit));
    this.normalNode = transformNormalToView(
      normalize(mix(fine.normal, coarse.normal, share).add(grit.normal.mul(0.6))),
    );
    this.roughnessNode = mix(fine.arm.y, coarse.arm.y, share);
    this.aoNode = mix(fine.arm.x, coarse.arm.x, share);
    this.metalness = 0;
  }
}

/** The cut face of the nest: dark topsoil over paler loam, the hollows' walls smoothed. */
export class ScannedNestMaterial extends MeshStandardNodeMaterial {
  constructor(scan: GroundScan) {
    super();
    const soil = project(scan, TILE_MM.nest);
    const p = positionWorld;
    const wave = mx_noise_float(vec3(p.x.mul(0.03), p.y.mul(0.05), 3)).mul(9);
    const depth = p.y.negate().add(wave);
    const top = vec3(1.35, 1.32, 1.26);
    const loam = vec3(2.4, 2.32, 2.2);
    const clay = vec3(2.85, 2.65, 2.35);
    const layers = mix(mix(top, loam, smoothstep(6, 30, depth)), clay, smoothstep(58, 92, depth));
    const streaks = mx_noise_float(vec3(p.x.mul(0.06), p.y.mul(0.35), 8))
      .mul(0.12)
      .add(1);
    const hollow = smoothstep(-1.2, -5, p.z);
    const walls = mix(vec3(1), vec3(1.22, 1.16, 1.08), hollow);
    const grit = project(scan, TILE_MM.grit);
    this.colorNode = soil.color.mul(layers).mul(streaks).mul(walls).mul(gritty(grit));
    this.normalNode = transformNormalToView(normalize(soil.normal.add(grit.normal.mul(0.6))));
    this.roughnessNode = mix(soil.arm.y, float(0.72), hollow.mul(0.5));
    this.aoNode = soil.arm.x;
    this.metalness = 0;
  }
}

/** Loose crumbs and pebbles: `tint` per instance over a mottled surface. */
export class GrainMaterial extends MeshStandardNodeMaterial {
  constructor(scan: GroundScan, kind: 'crumb' | 'pebble') {
    super();
    const crumb = kind === 'crumb';
    const skin = project(scan, crumb ? 17 : 46);
    const mottle = mx_noise_float(positionWorld.mul(crumb ? 1.6 : 0.5))
      .mul(0.2)
      .add(1);
    const speckle = mx_noise_float(positionWorld.mul(7)).mul(0.12).add(1);
    const stone = mix(vec3(0.2, 0.17, 0.135), skin.color.mul(1.3), 0.35).mul(speckle);
    this.colorNode = (crumb ? skin.color.mul(DUG_SOIL) : stone).mul(mottle);
    const bumps = crumb ? 1 : 0.4;
    this.normalNode = transformNormalToView(
      normalize(mix(normalWorldGeometry, skin.normal, bumps)),
    );
    this.roughness = crumb ? 0.96 : 0.62;
    this.metalness = 0;
  }
}
