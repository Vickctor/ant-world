import { type BirdMesh, carriedBy } from '../bird/BirdMesh';
import { type Colour, mixed, shade } from '../bird/plumage';
import { Vector3 } from '../gfx/three';
import { smoothstep } from '../shapes/noise';
import type { AnimalShape } from './AnimalView';
import { addCoat, towards } from './coat';
import { type At, addBall, addBristle, addTube, sided, type TubeShape } from './tube';

export const SQUIRREL_BONE = {
  root: 0,
  hips: 1,
  chest: 2,
  head: 3,
  /** Left and right. */
  arm: 4,
  hand: 6,
  thigh: 8,
  foot: 10,
  tail: 12,
  lid: 18,
  acorn: 20,
} as const;
export const SQUIRREL_TAIL = 6;
const EYE: At = [13.4, 86, 73];
const ARM: At = [14, 54, 30];
const HAND: At = [15, 29, 26];
const THIGH: At = [20, 44, -40];
const FOOT: At = [24, 13, -44];

const RED: Colour = [0.34, 0.092, 0.022];
const DARK: Colour = [0.13, 0.034, 0.012];
const WHITE: Colour = [0.72, 0.66, 0.56];
const RING: Colour = [0.42, 0.2, 0.09];
const BLACK: Colour = [0.006, 0.004, 0.003];

const { hips, chest, head, arm, hand, thigh, foot, tail, lid, acorn } = SQUIRREL_BONE;

/** The tail at rest: straight back; its bones raise it. */
const tailZ = (k: number) => -76 - k * 30;

const BODY: TubeShape = {
  sections: [
    { at: [0, 42, -84], r: [2, 2], bone: hips },
    { at: [0, 44, -74], r: [18, 19], bone: hips },
    { at: [0, 48, -52], r: [29, 30], bone: hips },
    { at: [0, 52, -22], r: [28, 29], bone: hips },
    { at: [0, 57, 8], r: [24, 26], bone: chest },
    { at: [0, 64, 32], r: [20, 22], bone: chest },
    { at: [0, 73, 50], r: [15.5, 16.5], bone: head },
    { at: [0, 78, 60], r: [12, 12], bone: head },
  ],
  ...{ rows: 34, sides: 30, look: (_, up) => ({ colour: coatAt(up), roughness: 0.9 }) },
};
const HEAD: TubeShape = {
  sections: [
    { at: [0, 78, 46], r: [12, 12], bone: head },
    { at: [0, 82, 58], r: [17, 17], bone: head },
    { at: [0, 81, 74], r: [14.5, 14], bone: head },
    { at: [0, 76, 88], r: [8.6, 8.4], bone: head },
    { at: [0, 74, 95], r: [5.2, 5], bone: head },
    { at: [0, 74, 98], r: [0.5, 0.5], bone: head },
  ],
  ...{ rows: 24, sides: 24, look: (_, up) => ({ colour: coatAt(up + 0.12), roughness: 0.9 }) },
};
const TAIL: TubeShape = {
  sections: [
    { at: [0, 48, -66], r: [5, 5], bone: hips },
    ...Array.from({ length: SQUIRREL_TAIL }, (_, k) => ({
      ...{ at: [0, 48, tailZ(k)] as const, r: [6, 5] as const, bone: tail + k },
    })),
    { at: [0, 48, tailZ(SQUIRREL_TAIL - 1) - 22], r: [1, 1], bone: tail + SQUIRREL_TAIL - 1 },
  ],
  ...{ rows: 30, sides: 10, look: () => ({ colour: DARK, roughness: 0.95 }) },
};

/** The red squirrel (Sciurus vulgaris) in its winter coat: tufted ears, a long bushy tail. */
export const SQUIRREL_SHAPE: AnimalShape = {
  name: 'Squirrel',
  bones: [
    { parent: -1, at: [0, 0, 0] },
    { parent: 0, at: [0, 44, -50] },
    { parent: 1, at: [0, 54, 0] },
    { parent: 2, at: [0, 70, 46] },
    { parent: 2, at: ARM },
    { parent: 2, at: sided(ARM, -1) },
    { parent: arm, at: HAND },
    { parent: arm + 1, at: sided(HAND, -1) },
    { parent: 1, at: THIGH },
    { parent: 1, at: sided(THIGH, -1) },
    { parent: thigh, at: FOOT },
    { parent: thigh + 1, at: sided(FOOT, -1) },
    ...Array.from({ length: SQUIRREL_TAIL }, (_, k) => ({
      ...{ parent: k === 0 ? 1 : tail + k - 1, at: [0, 48, tailZ(k)] as const },
    })),
    { parent: 3, at: EYE },
    { parent: 3, at: sided(EYE, -1) },
    { parent: 3, at: [0, 70, 102] },
  ],
  draw,
  ...{ roundMm: 380, clickMm: 90, middleMm: 60, shadow: 2.4 },
};

function draw(mesh: BirdMesh): void {
  addTube(mesh, BODY);
  addTube(mesh, HEAD);
  addTube(mesh, TAIL);
  const fur = (up: number): readonly [Colour, Colour, Colour] => {
    const colour = coatAt(up);
    return [shade(colour, 0.7), colour, shade(colour, 1.3)];
  };
  addCoat(mesh, BODY, {
    ...{ count: 2_600, seed: 41, mm: [10, 1], lies: 0.75, soft: 0.8, wild: 0.4 },
    ...{ swept: towards(0, -0.1, -1), colours: (_: number, up: number) => fur(up) },
    grows: () => true,
  });
  addCoat(mesh, HEAD, {
    ...{ count: 900, seed: 42, mm: [6, 0.8], lies: 0.8, soft: 0.85, wild: 0.3 },
    ...{ swept: towards(0, 0, -1), colours: (_: number, up: number) => fur(up + 0.12) },
    grows: (along) => along < 0.86,
  });
  // The tail's long hair lies out to both sides like a feather's.
  addCoat(mesh, TAIL, {
    ...{ count: 2_400, seed: 43, mm: [40, 1.3], lies: 0.42, soft: 0.45, wild: 0.4 },
    swept: towards(0, 0, -1),
    colours: (along) => [
      DARK,
      mixed(RED, DARK, 0.45 * smoothstep(0.3, 1, along)),
      shade(RED, 1.25),
    ],
    grows: (along, up) => along > 0.06 && Math.abs(up) < 0.93,
  });
  addBall(mesh, [0, 75.5, 97.5], [3, 2.4, 2], head, () => ({ colour: DARK, roughness: 0.35 }));
  for (const side of [1, -1] as const) {
    addFace(mesh, side);
    addLimbs(mesh, side);
  }
  const nut = (way: Vector3) => ({
    colour: (way.z > 0.25 ? [0.16, 0.1, 0.05] : [0.27, 0.135, 0.035]) as Colour,
    roughness: way.z > 0.25 ? 0.9 : 0.3,
  });
  addBall(mesh, [0, 70, 102], [6.3, 6.3, 9], acorn, nut, [10, 14]);
}

/** Red over the back, white under it, with a sharp edge. */
function coatAt(up: number): Colour {
  const back = mixed(RED, DARK, 0.35 * smoothstep(0.6, 1, up));
  return mixed(back, WHITE, smoothstep(-0.42, -0.58, up));
}

function addFace(mesh: BirdMesh, side: 1 | -1): void {
  const own = side === 1 ? 0 : 1;
  const at = sided(EYE, side);
  addBall(mesh, at, 5, head, (way) => {
    const ring = way.x * side < 0.3;
    return ring ? { colour: RING, roughness: 0.8 } : { colour: BLACK, roughness: 0.05 };
  });
  addBall(mesh, at, 5.3, lid + own, () => ({ colour: shade(RED, 0.9), roughness: 0.85 }));
  addTube(mesh, {
    sections: [
      { at: sided([10, 94, 56], side), r: [6.5, 3], bone: head },
      { at: sided([12.5, 104, 54], side), r: [6.5, 2.2], bone: head },
      { at: sided([14, 113, 52], side), r: [3.4, 1.5], bone: head },
      { at: sided([14.3, 117, 51], side), r: [0.3, 0.3], bone: head },
    ],
    ...{ rows: 10, sides: 12, look: () => ({ colour: shade(RED, 0.8), roughness: 0.9 }) },
  });
  for (let k = 0; k < 26; k++) {
    const [across, on] = [((k % 5) - 2) * 1.2, Math.floor(k / 5) * 1.6];
    const root = new Vector3(...sided([13.6 + across, 109 + on, 51.5], side));
    const way = new Vector3(side * (0.14 + across * 0.05), 1, -0.22 + ((k * 7) % 5) * 0.03);
    addBristle(mesh, {
      ...{ at: root, way: way.normalize(), mm: [17, 0.7], skin: carriedBy(head), soft: 0.4 },
      ...{ colours: [DARK, DARK, shade(RED, 0.7)], normal: new Vector3(0, 0.3, 1) },
    });
  }
  for (let k = 0; k < 6; k++) {
    const root = new Vector3(...sided([6, 73 + (k % 3) * 1.6, 90], side));
    const way = new Vector3(side, 0.15 - 0.16 * (k % 3), 0.1 - 0.25 * Math.floor(k / 3));
    addBristle(mesh, {
      ...{ at: root, way: way.normalize(), mm: [24, 0.25], skin: carriedBy(head), soft: 0.5 },
      ...{ colours: [BLACK, BLACK, BLACK], normal: new Vector3(0, 1, 0) },
    });
  }
}

function addLimbs(mesh: BirdMesh, side: 1 | -1): void {
  const own = side === 1 ? 0 : 1;
  const look = () => ({ colour: shade(RED, 0.92), roughness: 0.9 });
  const limb = (points: readonly (readonly [At, number, number])[], rows: number) =>
    addTube(mesh, {
      sections: points.map(([at, r, bone]) => ({
        ...{ at: sided(at, side), r: [r, r] as const, bone: bone + own },
      })),
      ...{ rows, sides: 14, look },
    });
  limb(
    [
      [[13, 56, 30], 9, arm],
      [[15, 42, 26], 7, arm],
      [[15, 29, 26], 5, hand],
      [[15, 14, 30], 4, hand],
      [[15, 5, 33], 3.6, hand],
      [[15, 2.6, 41], 3, hand],
      [[15, 2.2, 45], 0.4, hand],
    ],
    22,
  );
  limb(
    [
      [[19, 48, -48], 15, thigh],
      [[23, 38, -34], 16, thigh],
      [[25, 26, -32], 10, thigh],
      [[24, 14, -44], 6, foot],
      [[24, 5, -47], 5, foot],
      [[25, 4, -30], 5, foot],
      [[26, 3.2, -14], 4.6, foot],
      [[26, 2.6, -8], 0.6, foot],
    ],
    30,
  );
  const claw = { colour: BLACK, roughness: 0.4 };
  for (let k = 0; k < 9; k++) {
    const fore = k < 4;
    const off = fore ? (k - 1.5) * 1.8 : (k - 6) * 2.1;
    const [x, z, bone] = fore ? [15, 43, hand] : [26, -10, foot];
    addTube(mesh, {
      sections: [
        { at: sided([x + off, 3, z], side), r: [1.3, 1.2], bone: bone + own },
        { at: sided([x + off * 1.35, 3.2, z + 6], side), r: [1.1, 1], bone: bone + own },
        { at: sided([x + off * 1.5, 0.8, z + 11], side), r: [0.1, 0.1], bone: bone + own },
      ],
      ...{ rows: 5, sides: 6, look: (along: number) => (along > 0.6 ? claw : look()) },
    });
  }
}
