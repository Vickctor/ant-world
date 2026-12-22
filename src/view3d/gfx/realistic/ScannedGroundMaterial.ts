import {
  float,
  mix,
  mx_noise_float,
  normalize,
  normalWorldGeometry,
  positionWorld,
  smoothstep,
  transformNormalToView,
  vec3,
} from 'three/tsl';
import { MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { DUG_SOIL } from './GrainMaterial';
import { type Projected, project } from './project';
import type { ScanMaps } from './ScanMaps';

/** The scan repeats after this many mm. */
const TILE_MM = { litter: 120, crumbs: 34, nest: 52, grit: 9.5 } as const;

/** Laid from all three axes in world mm. */
function projectWorld(scan: ScanMaps, tileMm: number): Projected {
  return project(scan, tileMm, positionWorld, normalWorldGeometry as Node<'vec3'>);
}

/** The scan once more, tiny: keeps the soil sharp when the camera is at an ant's side. */
function gritty(grit: Projected): Node<'float'> {
  return grit.color.g.mul(5.5).add(0.45).clamp(0.55, 1.6) as Node<'float'>;
}

/** The garden's floor: a scanned forest soil, drier and paler on the nest's mound. */
export class ScannedGardenMaterial extends MeshStandardNodeMaterial {
  /** `stony` lies in patches over the fine `soil`, which holds its detail at macro range. */
  constructor(stony: ScanMaps, soil: ScanMaps) {
    super();
    const coarse = projectWorld(stony, TILE_MM.litter);
    const fine = projectWorld(soil, TILE_MM.crumbs);
    const patches = mx_noise_float(positionWorld.mul(0.025)).mul(0.5).add(0.5);
    const mound = smoothstep(40, 16, positionWorld.xz.length());
    const share = smoothstep(0.42, 0.72, patches.sub(mound)).mul(0.75);
    const humus = fine.color
      .mul(vec3(1.75, 1.72, 1.66))
      .mul(mix(float(0.75), float(1.15), patches));
    const fresh = fine.color.mul(DUG_SOIL);
    const crumbs = mix(humus, fresh, mound.mul(0.8));
    const grit = projectWorld(soil, TILE_MM.grit);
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
  constructor(scan: ScanMaps) {
    super();
    const soil = projectWorld(scan, TILE_MM.nest);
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
    const grit = projectWorld(scan, TILE_MM.grit);
    this.colorNode = soil.color.mul(layers).mul(streaks).mul(walls).mul(gritty(grit));
    this.normalNode = transformNormalToView(normalize(soil.normal.add(grit.normal.mul(0.6))));
    this.roughnessNode = mix(soil.arm.y, float(0.72), hollow.mul(0.5));
    this.aoNode = soil.arm.x;
    this.metalness = 0;
  }
}
