import { ANT_PARTS, type AntPart } from './antColors';
import { ANT_BONES, type AntBone, boneIndex } from './antRig';

/**
 * A worker ant generated in TypeScript: rigid low-poly parts on the contract skeleton.
 * It is the subject of the M0-05 render measurement, and later the stand-in whenever the
 * Blender asset is missing. Units: millimetres; +Y up, forward +Z, origin on the ground
 * under the thorax (docs/ASSETS.md). About 360 triangles, like the LOD1 asset.
 */

/** Geometry of one crowd mesh, flat shaded (non-indexed): one rigid bone per vertex. */
export interface CrowdMeshData {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  /** Two floats per vertex: bone index, body part (a column of the colour table). */
  readonly bonePart: Float32Array;
  readonly triangleCount: number;
}

type Vec3 = readonly [number, number, number];

/** Joints of the body bones; leg joints follow from `LEG_LAYOUT`. */
const BODY_JOINTS: Readonly<Record<string, Vec3>> = {
  root: [0, 0, 0],
  mesosoma: [0, 0.62, 0.15],
  head: [0, 0.75, 0.85],
  'antenna_scape.L': [0.2, 0.95, 1.55],
  'antenna_scape.R': [-0.2, 0.95, 1.55],
  'antenna_funiculus.L': [0.45, 1.25, 1.85],
  'antenna_funiculus.R': [-0.45, 1.25, 1.85],
  'mandible.L': [0.15, 0.55, 1.62],
  'mandible.R': [-0.15, 0.55, 1.62],
  socket_mouth: [0, 0.5, 1.9],
  gaster: [0, 0.62, -0.55],
};

/** Per leg pair: where the coxa sits along the body, and how far forward the foot reaches (mm). */
const LEG_LAYOUT: Readonly<Record<string, { readonly z: number; readonly reach: number }>> = {
  front: { z: 0.55, reach: 0.45 },
  mid: { z: 0.15, reach: 0 },
  hind: { z: -0.25, reach: -0.5 },
};

/** Bind-pose joint (pivot) position of every bone. */
export const PLACEHOLDER_JOINTS = Object.fromEntries(
  ANT_BONES.map((name) => [name, jointOf(name)]),
) as Readonly<Record<AntBone, Vec3>>;

function jointOf(name: AntBone): Vec3 {
  const body = BODY_JOINTS[name];
  if (body) return body;
  const [, pair = '', segment, side] = /^leg_(\w+)_(coxa|femur|tibia)\.([LR])$/.exec(name) ?? [];
  const layout = LEG_LAYOUT[pair];
  if (!layout) throw new Error(`No placeholder joint for bone ${name}`);
  const x = side === 'L' ? 1 : -1;
  const { z, reach } = layout;
  if (segment === 'coxa') return [0.18 * x, 0.4, z];
  if (segment === 'femur') return [0.38 * x, 0.38, z + reach * 0.15];
  return [0.95 * x, 0.8, z + reach * 0.6];
}

/** Foot tip of each leg, the end of its tibia. */
function footOf(tibia: AntBone): Vec3 {
  const [x, , z] = PLACEHOLDER_JOINTS[tibia];
  const coxa = PLACEHOLDER_JOINTS[tibia.replace('tibia', 'coxa') as AntBone];
  return [Math.sign(x) * 1.45, 0, coxa[2] + (z - coxa[2]) * 1.6];
}

const part = (name: AntPart): number => ANT_PARTS.indexOf(name);
const PART_BODY = part('body');
const PART_EYE = part('eye');
const PART_LIMB = part('limb');

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: legacy (M2-02b, ADR-0033): split it when you next change it
export function buildPlaceholderAnt(): CrowdMeshData {
  const mesh = new MeshWriter();
  const head = boneIndex('head');

  mesh.ellipsoid(boneIndex('mesosoma'), [0, 0.62, 0.15], [0.3, 0.3, 0.7], 6, 5, PART_BODY);
  mesh.ellipsoid(head, [0, 0.72, 1.2], [0.5, 0.45, 0.5], 7, 5, PART_BODY);
  mesh.ellipsoid(head, [0.42, 0.85, 1.35], [0.14, 0.14, 0.14], 4, 3, PART_EYE);
  mesh.ellipsoid(head, [-0.42, 0.85, 1.35], [0.14, 0.14, 0.14], 4, 3, PART_EYE);
  mesh.ellipsoid(boneIndex('gaster'), [0, 0.62, -0.62], [0.12, 0.18, 0.12], 4, 3, PART_BODY);
  mesh.ellipsoid(boneIndex('gaster'), [0, 0.72, -1.3], [0.62, 0.55, 0.72], 8, 5, PART_BODY);

  for (const side of ['L', 'R'] as const) {
    const sign = side === 'L' ? 1 : -1;
    const scape = `antenna_scape.${side}` as const;
    const funiculus = `antenna_funiculus.${side}` as const;
    mesh.prism(
      boneIndex(scape),
      PLACEHOLDER_JOINTS[scape],
      PLACEHOLDER_JOINTS[funiculus],
      0.05,
      PART_LIMB,
    );
    mesh.prism(
      boneIndex(funiculus),
      PLACEHOLDER_JOINTS[funiculus],
      [0.55 * sign, 1.05, 2.45],
      0.045,
      PART_LIMB,
    );
    mesh.prism(
      boneIndex(`mandible.${side}`),
      PLACEHOLDER_JOINTS[`mandible.${side}`],
      [-0.02 * sign, 0.5, 1.85],
      0.06,
      PART_BODY,
    );

    for (const pair of ['front', 'mid', 'hind'] as const) {
      const coxa = `leg_${pair}_coxa.${side}` as const;
      const femur = `leg_${pair}_femur.${side}` as const;
      const tibia = `leg_${pair}_tibia.${side}` as const;
      mesh.prism(
        boneIndex(coxa),
        PLACEHOLDER_JOINTS[coxa],
        PLACEHOLDER_JOINTS[femur],
        0.09,
        PART_LIMB,
      );
      mesh.prism(
        boneIndex(femur),
        PLACEHOLDER_JOINTS[femur],
        PLACEHOLDER_JOINTS[tibia],
        0.07,
        PART_LIMB,
      );
      mesh.prism(boneIndex(tibia), PLACEHOLDER_JOINTS[tibia], footOf(tibia), 0.05, PART_LIMB);
    }
  }
  return mesh.finish();
}

/** Accumulates flat-shaded triangles, each oriented away from its part's centre. */
class MeshWriter {
  readonly #positions: number[] = [];
  readonly #normals: number[] = [];
  readonly #bonePart: number[] = [];

  ellipsoid(
    bone: number,
    center: Vec3,
    radii: Vec3,
    segments: number,
    rings: number,
    bodyPart: number,
  ): void {
    const point = (ring: number, segment: number): Vec3 => {
      const theta = (Math.PI * ring) / rings;
      const phi = (2 * Math.PI * segment) / segments;
      return [
        center[0] + radii[0] * Math.sin(theta) * Math.cos(phi),
        center[1] + radii[1] * Math.cos(theta),
        center[2] + radii[2] * Math.sin(theta) * Math.sin(phi),
      ];
    };
    for (let ring = 0; ring < rings; ring++) {
      for (let segment = 0; segment < segments; segment++) {
        const a = point(ring, segment);
        const b = point(ring + 1, segment);
        const c = point(ring + 1, segment + 1);
        const d = point(ring, segment + 1);
        if (ring > 0) this.#triangle(bone, bodyPart, center, a, b, d);
        if (ring < rings - 1) this.#triangle(bone, bodyPart, center, b, c, d);
      }
    }
  }

  /** A three-sided prism from `from` to `to` (the LOD1 leg shape). */
  prism(bone: number, from: Vec3, to: Vec3, radius: number, bodyPart: number): void {
    const axis = normalize(sub(to, from));
    const helper: Vec3 = Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = normalize(cross(axis, helper));
    const v = cross(axis, u);
    const ring = (base: Vec3, k: number): Vec3 => {
      const angle = (2 * Math.PI * k) / 3;
      const cu = Math.cos(angle) * radius;
      const cv = Math.sin(angle) * radius;
      return [
        base[0] + u[0] * cu + v[0] * cv,
        base[1] + u[1] * cu + v[1] * cv,
        base[2] + u[2] * cu + v[2] * cv,
      ];
    };
    const middle: Vec3 = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2];
    for (let k = 0; k < 3; k++) {
      const a = ring(from, k);
      const b = ring(from, k + 1);
      const c = ring(to, k + 1);
      const d = ring(to, k);
      this.#triangle(bone, bodyPart, middle, a, b, c);
      this.#triangle(bone, bodyPart, middle, a, c, d);
    }
  }

  finish(): CrowdMeshData {
    return {
      positions: new Float32Array(this.#positions),
      normals: new Float32Array(this.#normals),
      bonePart: new Float32Array(this.#bonePart),
      triangleCount: this.#positions.length / 9,
    };
  }

  #triangle(bone: number, bodyPart: number, inside: Vec3, a: Vec3, b: Vec3, c: Vec3): void {
    let normal = normalize(cross(sub(b, a), sub(c, a)));
    const centroid: Vec3 = [
      (a[0] + b[0] + c[0]) / 3,
      (a[1] + b[1] + c[1]) / 3,
      (a[2] + b[2] + c[2]) / 3,
    ];
    let corners = [a, b, c];
    if (dot(normal, sub(centroid, inside)) < 0) {
      normal = [-normal[0], -normal[1], -normal[2]];
      corners = [a, c, b];
    }
    for (const corner of corners) {
      this.#positions.push(corner[0], corner[1], corner[2]);
      this.#normals.push(normal[0], normal[1], normal[2]);
      this.#bonePart.push(bone, bodyPart);
    }
  }
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function normalize(a: Vec3): Vec3 {
  const length = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
}
