import {
  mix,
  mx_noise_float,
  normalize,
  normalWorldGeometry,
  positionWorld,
  transformNormalToView,
  vec3,
} from 'three/tsl';
import { MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { FILM } from '../filmLook';
import { project } from './project';
import type { ScanMaps } from './ScanMaps';

/** Loam dug out of the nest, where the scan gives only its detail: the mound's colour (terrainMesh.ts). */
const LOAM = FILM ? vec3(0.25, 0.178, 0.112) : vec3(0.46, 0.36, 0.235);

/** Loose crumbs and pebbles: `tint` per instance over a mottled surface. */
export class GrainMaterial extends MeshStandardNodeMaterial {
  constructor(scan: ScanMaps, kind: 'crumb' | 'pebble') {
    super();
    const crumb = kind === 'crumb';
    const skin = project(scan, crumb ? 17 : 46, positionWorld, normalWorldGeometry as Node<'vec3'>);
    const mottle = mx_noise_float(positionWorld.mul(crumb ? 1.6 : 0.5))
      .mul(0.2)
      .add(1);
    const speckle = mx_noise_float(positionWorld.mul(7)).mul(0.12).add(1);
    const stone = mix(vec3(0.2, 0.17, 0.135), skin.color.mul(1.3), 0.35).mul(speckle);
    this.colorNode = (crumb ? LOAM.mul(skin.tone) : stone).mul(mottle);
    const bumps = crumb ? 1 : 0.4;
    this.normalNode = transformNormalToView(
      normalize(mix(normalWorldGeometry, skin.normal, bumps)),
    );
    this.roughness = crumb ? 0.96 : 0.62;
    this.metalness = 0;
  }
}
