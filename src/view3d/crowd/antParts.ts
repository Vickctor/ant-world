import { FILM } from '../gfx/filmLook';
import { type BufferGeometry, Vector3 } from '../gfx/three';
import { addLoft, type LoftOptions, loftPoint, type Station } from '../shapes/loft';
import { randomStream, smoothstep } from '../shapes/noise';
import { type MeshDetail, type SurfaceLook, SurfaceMesh } from '../shapes/SurfaceMesh';
import { ANT_PARTS } from './antColors';

/**
 * The realistic black garden ant (Lasius niger), in mm, looking along +z, up +y. An ant's
 * shell is a set of stiff plates on joints, so every part is a rigid mesh of its own and the
 * crowd needs no soft skinning. The origin of a part is its joint; `antMesh.ts` puts them on the
 * game's skeleton.
 */
export const LEG_PAIRS = ['front', 'mid', 'hind'] as const;
export type LegPair = (typeof LEG_PAIRS)[number];
export const LEG_SEGMENTS = ['coxa', 'femur', 'tibia', 'tarsus'] as const;
export type LegSegment = (typeof LEG_SEGMENTS)[number];
export type AntPart =
  'mesosoma' | 'head' | 'gaster' | 'mandible' | 'scape' | 'funiculus' | `${LegPair}_${LegSegment}`;

export const LEG_LENGTHS: Readonly<Record<LegPair, Readonly<Record<LegSegment, number>>>> = {
  front: { coxa: 0.34, femur: 0.98, tibia: 0.8, tarsus: 0.86 },
  mid: { coxa: 0.26, femur: 1.02, tibia: 0.88, tarsus: 0.92 },
  hind: { coxa: 0.28, femur: 1.26, tibia: 1.16, tarsus: 1.16 },
};

const PART = {
  body: ANT_PARTS.indexOf('body'),
  bodyLight: ANT_PARTS.indexOf('bodyLight'),
  limb: ANT_PARTS.indexOf('limb'),
  eye: ANT_PARTS.indexOf('eye'),
  mandible: ANT_PARTS.indexOf('mandible'),
} as const;

const SHELL: SurfaceLook = {
  color: [0.02, 0.0125, 0.009],
  roughness: 0.36,
  soft: 0.05,
  part: PART.body,
};
export const LIMB: SurfaceLook = {
  // The film's sun is stronger: legs that let it through take on the soil's own brown.
  color: FILM ? [0.022, 0.012, 0.008] : [0.05, 0.024, 0.012],
  roughness: 0.38,
  soft: FILM ? 0.12 : 0.35,
  part: PART.limb,
};
export const FOOT: SurfaceLook = {
  color: FILM ? [0.052, 0.027, 0.015] : [0.12, 0.058, 0.026],
  roughness: 0.45,
  soft: FILM ? 0.22 : 0.5,
  part: PART.limb,
};
const JAW: SurfaceLook = {
  color: [0.085, 0.033, 0.014],
  roughness: 0.3,
  soft: 0.3,
  part: PART.mandible,
};
const EYE: SurfaceLook = { color: [0.006, 0.006, 0.007], roughness: 0.16, soft: 0, part: PART.eye };
const HAIR: SurfaceLook = {
  color: [0.27, 0.2, 0.12],
  roughness: 0.5,
  soft: 0.8,
  part: PART.bodyLight,
};

function blend(a: SurfaceLook, b: SurfaceLook, t: number): SurfaceLook {
  const mix = (x: number, y: number): number => x + (y - x) * t;
  return {
    color: [mix(a.color[0], b.color[0]), mix(a.color[1], b.color[1]), mix(a.color[2], b.color[2])],
    roughness: mix(a.roughness, b.roughness),
    soft: mix(a.soft, b.soft),
    // A surface is one part throughout, the first look's.
    part: a.part ?? 0,
  };
}

/** A share of the full detail, or exactly how fine. */
type AntDetail = number | MeshDetail;

interface HairCoat {
  readonly count: number;
  readonly length: number;
  readonly seed: number;
  /** 1 lets the hairs grow on the upper side only. */
  readonly top: number;
}

/** Standing hairs on a loft, leaning back as on the living ant. */
function addHairs(
  mesh: SurfaceMesh,
  stations: readonly Station[],
  options: LoftOptions,
  coat: HairCoat,
): void {
  const random = randomStream(coat.seed);
  const root = new Vector3();
  const ahead = new Vector3();
  const around = new Vector3();
  for (let i = 0; i < coat.count; i++) {
    const u = 0.05 + random() * 0.9;
    const angle = coat.top > 0 ? Math.PI * (0.02 + 0.96 * random()) : Math.PI * 2 * random();
    loftPoint(stations, options, u, angle, root);
    loftPoint(stations, options, u + 0.01, angle, ahead).sub(root);
    loftPoint(stations, options, u, angle + 0.02, around).sub(root);
    const normal = ahead.cross(around).normalize();
    if (normal.x * Math.cos(angle) + normal.y * Math.sin(angle) < 0) normal.negate();
    normal.z -= 0.45 + 0.4 * random();
    normal.x += (random() - 0.5) * 0.4;
    const length = coat.length * (0.6 + 0.6 * random());
    mesh.spike(root, normal.normalize().multiplyScalar(length), 0.005, HAIR);
  }
}

const GASTER: readonly Station[] = [
  { z: -0.36, y: 0.02, rx: 0.14, ry: 0.16 },
  { z: -0.55, y: 0.06, rx: 0.46, ry: 0.42 },
  { z: -0.95, y: 0.08, rx: 0.66, ry: 0.58 },
  { z: -1.4, y: 0.04, rx: 0.64, ry: 0.56 },
  { z: -1.8, y: -0.05, rx: 0.42, ry: 0.39 },
  { z: -2.1, y: -0.12, rx: 0.13, ry: 0.13 },
];
/** Where one plate of the gaster slides over the next. */
const PLATE_EDGES = [0.42, 0.62, 0.78, 0.9] as const;

function plates(u: number): number {
  let scale = 1;
  for (const edge of PLATE_EDGES) {
    const past = u - edge;
    if (past > 0 && past < 0.1) scale -= 0.05 * (1 - past / 0.1);
  }
  return scale;
}

function gaster(detail: AntDetail): BufferGeometry {
  const mesh = new SurfaceMesh(detail);
  const rim = (u: number): number =>
    Math.max(...PLATE_EDGES.map((edge) => 1 - smoothstep(0, 0.018, Math.abs(u - edge + 0.008))));
  const options: LoftOptions = {
    rings: 90,
    sides: 44,
    round: [0.2, 0.14],
    relief: plates,
    look: (u) => blend(SHELL, JAW, rim(u) * 0.55),
  };
  addLoft(mesh, GASTER, options);
  addHairs(mesh, GASTER, options, { count: 420, length: 0.12, seed: 3, top: 0 });
  // The petiole: the upright scale between the mesosoma and the gaster.
  const petiole: readonly Station[] = [
    { z: 0.04, y: -0.04, rx: 0.08, ry: 0.08 },
    { z: -0.1, y: 0.03, rx: 0.13, ry: 0.14 },
    { z: -0.18, y: 0.12, rx: 0.17, ry: 0.27 },
    { z: -0.25, y: 0.05, rx: 0.12, ry: 0.15 },
    { z: -0.42, y: 0.0, rx: 0.09, ry: 0.1 },
  ];
  addLoft(mesh, petiole, { rings: 26, sides: 24, round: [0.1, 0.1], look: () => SHELL });
  return mesh.build();
}

const MESOSOMA: readonly Station[] = [
  { z: 0.72, y: 0.1, rx: 0.11, ry: 0.12 },
  { z: 0.55, y: 0.13, rx: 0.27, ry: 0.25 },
  { z: 0.3, y: 0.13, rx: 0.36, ry: 0.32 },
  { z: 0.02, y: 0.09, rx: 0.27, ry: 0.29 },
  { z: -0.17, y: 0.02, rx: 0.22, ry: 0.22 },
  { z: -0.38, y: 0.04, rx: 0.25, ry: 0.26 },
  { z: -0.62, y: -0.04, rx: 0.19, ry: 0.19 },
  { z: -0.74, y: -0.09, rx: 0.09, ry: 0.09 },
];

function mesosoma(detail: AntDetail): BufferGeometry {
  const mesh = new SurfaceMesh(detail);
  const seam = (u: number): number =>
    1 - 0.05 * Math.max(1 - Math.abs(u - 0.4) / 0.012, 1 - Math.abs(u - 0.6) / 0.014, 0);
  const options: LoftOptions = {
    rings: 72,
    sides: 36,
    round: [0.12, 0.1],
    relief: seam,
    look: (_u, angle) => blend(SHELL, LIMB, smoothstep(0.1, -0.9, Math.sin(angle)) * 0.5),
  };
  addLoft(mesh, MESOSOMA, options);
  addHairs(mesh, MESOSOMA, options, { count: 170, length: 0.12, seed: 5, top: 1 });
  return mesh.build();
}

const HEAD: readonly Station[] = [
  { z: -0.1, y: 0.0, rx: 0.2, ry: 0.16 },
  { z: 0.06, y: 0.01, rx: 0.41, ry: 0.27 },
  { z: 0.3, y: 0.0, rx: 0.46, ry: 0.31 },
  { z: 0.56, y: -0.05, rx: 0.41, ry: 0.27 },
  { z: 0.77, y: -0.12, rx: 0.3, ry: 0.19 },
  { z: 0.88, y: -0.17, rx: 0.2, ry: 0.1 },
];

function head(detail: AntDetail): BufferGeometry {
  const mesh = new SurfaceMesh(detail);
  const options: LoftOptions = {
    rings: 56,
    sides: 44,
    round: [0.24, 0.1],
    // The back of the head is dented in its middle.
    relief: (u, angle) => 1 - 0.1 * smoothstep(0.24, 0, u) * Math.max(0, Math.sin(angle)) ** 2,
    look: (u) => blend(SHELL, JAW, smoothstep(0.7, 1, u) * 0.6),
  };
  addLoft(mesh, HEAD, options);
  addHairs(mesh, HEAD, options, { count: 150, length: 0.09, seed: 9, top: 1 });
  for (const side of [-1, 1]) {
    mesh.grid(
      16,
      20,
      (u, v, out) => {
        const [polar, turn] = [u * Math.PI, v * Math.PI * 2];
        out.set(
          side * 0.405 + Math.sin(polar) * Math.cos(turn) * 0.07,
          0.105 + Math.sin(polar) * Math.sin(turn) * 0.105,
          0.31 + Math.cos(polar) * 0.13,
        );
        return EYE;
      },
      { wrap: true },
    );
  }
  return mesh.build();
}

export interface LimbShape {
  readonly length: number;
  /** Radii along the limb, evenly spaced. */
  readonly radii: readonly number[];
  readonly look: SurfaceLook;
  readonly tip?: SurfaceLook;
  /** How far the middle bows upwards. */
  readonly bow?: number;
  readonly hairs: number;
  readonly hairMm?: number;
  readonly sides?: number;
}

/** A limb segment from the origin along +z. */
export function limb(shape: LimbShape, seed: number, detail: AntDetail): BufferGeometry {
  const { length, radii, bow = 0 } = shape;
  const last = radii.length - 1;
  const stations = radii.map((r, i): Station => {
    const t = i / last;
    return { z: t * length, y: Math.sin(t * Math.PI) * bow, rx: r, ry: r };
  });
  const mesh = new SurfaceMesh(detail);
  // Cut into very few rings, rounded ends would leave a spindle: a plain tube then.
  const round = mesh.detail.minRows < 3 ? 0 : 0.5 / last;
  const options: LoftOptions = {
    rings: 8 + last * 4,
    sides: shape.sides ?? 12,
    round: [round, round],
    look: (u) => blend(shape.look, shape.tip ?? shape.look, smoothstep(0.4, 1, u)),
  };
  addLoft(mesh, stations, options);
  addHairs(mesh, stations, options, {
    ...{ count: shape.hairs, length: shape.hairMm ?? 0.06, seed, top: 0 },
  });
  return mesh.build();
}

/** Beads on a string: the funiculus and the tarsus are chains of short segments. */
export function beads(count: number, from: number, to: number, waist: number): number[] {
  const radii: number[] = [];
  for (let i = 0; i < count; i++) {
    const r = from + ((to - from) * i) / Math.max(1, count - 1);
    radii.push(r * waist, r, r * 0.98);
  }
  radii.push((radii[radii.length - 1] ?? to) * 0.5);
  return radii;
}

/** The jaw: a flat, inward curved blade with teeth, for the left side (+x). */
export function mandible(detail: AntDetail): BufferGeometry {
  const mesh = new SurfaceMesh(detail);
  mesh.grid(
    26,
    12,
    (u, v, out) => {
      const angle = v * Math.PI * 2;
      const width = 0.095 * Math.sin(Math.PI * (0.22 + 0.72 * u)) + 0.012;
      const teeth = u > 0.45 && Math.cos(angle) < -0.6 ? 0.018 * Math.sin(u * 60) : 0;
      const x = 0.02 - 0.2 * u * u + Math.cos(angle) * width + teeth;
      out.set(x, -0.02 * u + Math.sin(angle) * width * 0.36, u * 0.4);
      return blend(JAW, SHELL, smoothstep(0.6, 1, u) * 0.8);
    },
    { wrap: true, flip: true },
  );
  return mesh.build();
}

function addLeg(
  parts: Map<AntPart, BufferGeometry>,
  pair: LegPair,
  seed: number,
  detail: AntDetail,
): void {
  const size = LEG_LENGTHS[pair];
  const coxa = pair === 'front' ? 0.125 : 0.1;
  parts.set(
    `${pair}_coxa`,
    limb(
      {
        length: size.coxa,
        radii: FILM ? [0.085, 0.12, 0.1, 0.065] : [coxa * 0.8, coxa, coxa * 0.6],
        look: LIMB,
        hairs: 6,
      },
      seed,
      detail,
    ),
  );
  parts.set(
    `${pair}_femur`,
    limb(
      {
        length: size.femur,
        radii: FILM ? [0.048, 0.08, 0.09, 0.07, 0.048] : [0.05, 0.088, 0.092, 0.07, 0.056],
        look: LIMB,
        bow: 0.03,
        hairs: 30,
      },
      seed + 1,
      detail,
    ),
  );
  parts.set(
    `${pair}_tibia`,
    limb(
      {
        length: size.tibia,
        radii: FILM ? [0.042, 0.05, 0.055, 0.056, 0.044] : [0.045, 0.054, 0.056, 0.058, 0.046],
        look: LIMB,
        tip: FOOT,
        hairs: 34,
      },
      seed + 2,
      detail,
    ),
  );
  parts.set(
    `${pair}_tarsus`,
    limb(
      {
        length: size.tarsus,
        radii: beads(5, 0.034, 0.024, 0.72),
        look: FOOT,
        // Bare: the sole is its lowest point, and it must not slip.
        hairs: 0,
        sides: 8,
      },
      seed + 3,
      detail,
    ),
  );
}

/** Every part's mesh, ready to be instanced; `detail` below 1 is for ants far away. */
export function buildAntParts(detail: AntDetail = 1): ReadonlyMap<AntPart, BufferGeometry> {
  const parts = new Map<AntPart, BufferGeometry>([
    ['mesosoma', mesosoma(detail)],
    ['head', head(detail)],
    ['gaster', gaster(detail)],
    ['mandible', mandible(detail)],
    [
      'scape',
      limb({ length: 0.92, radii: [0.045, 0.036, 0.042, 0.05], look: LIMB, hairs: 26 }, 21, detail),
    ],
    [
      'funiculus',
      limb(
        { length: 1.35, radii: beads(10, 0.04, 0.056, 0.7), look: LIMB, tip: FOOT, hairs: 60 },
        23,
        detail,
      ),
    ],
  ]);
  for (const [i, pair] of LEG_PAIRS.entries()) addLeg(parts, pair, 31 + i * 10, detail);
  return parts;
}

/** The scale left on a queen's thorax where a wing broke off, about 0.3 mm long. */
export function buildWingStub(detail: AntDetail = 1): BufferGeometry {
  const mesh = new SurfaceMesh(detail);
  const stations: readonly Station[] = [
    { z: 0.17, y: 0, rx: 0.04, ry: 0.02 },
    { z: 0, y: 0.01, rx: 0.07, ry: 0.03 },
    { z: -0.17, y: 0, rx: 0.03, ry: 0.015 },
  ];
  addLoft(mesh, stations, { rings: 14, sides: 12, round: [0.4, 0.4], look: () => JAW });
  return mesh.build();
}
