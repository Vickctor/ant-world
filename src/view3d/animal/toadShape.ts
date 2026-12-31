import type { BirdMesh } from '../bird/BirdMesh';
import { type Colour, mixed, shade } from '../bird/plumage';
import type { Vector3 } from '../gfx/three';
import { hash2, smoothstep } from '../shapes/noise';
import type { AnimalShape } from './AnimalView';
import { type At, addBall, addTube, type Look, sided, type TubeSection } from './tube';

/** The toad's bones: the lids left and right; the tongue lies along +z from its root. */
export const TOAD_BONE = {
  root: 0,
  body: 1,
  head: 2,
  jaw: 3,
  throat: 4,
  lid: 5,
  tongue: 7,
  tip: 8,
  eye: 9,
} as const;
/** The tongue is drawn this long, and stretched (mm). */
export const TONGUE_MM = 10;
const EYE: At = [12.6, 33.6, 25];
const TONGUE_AT: At = [0, 23.5, 34];

const SKIN: Colour = [0.17, 0.115, 0.062];
const DARK: Colour = [0.075, 0.048, 0.027];
const WART: Colour = [0.24, 0.12, 0.055];
const BELLY: Colour = [0.4, 0.34, 0.23];
const MOUTH: Colour = [0.55, 0.23, 0.2];
const GOLD: Colour = [0.62, 0.29, 0.05];
const BLACK: Colour = [0.005, 0.004, 0.003];

/** The common toad (Bufo bufo), 78 mm long, sitting. */
export const TOAD_SHAPE: AnimalShape = {
  name: 'Toad',
  bones: [
    { parent: -1, at: [0, 0, 0] },
    { parent: 0, at: [0, 10, -14] },
    { parent: 1, at: [0, 25, 10] },
    { parent: 2, at: [0, 22, 13] },
    { parent: 3, at: [0, 19, 25] },
    { parent: 2, at: EYE },
    { parent: 2, at: sided(EYE, -1) },
    { parent: 2, at: TONGUE_AT },
    { parent: 2, at: TONGUE_AT },
    { parent: 2, at: EYE },
    { parent: 2, at: sided(EYE, -1) },
  ],
  draw,
  ...{ roundMm: 190, clickMm: 44, middleMm: 22, shadow: 1.5 },
};

function draw(mesh: BirdMesh): void {
  const { body, head, jaw, throat, tongue, tip } = TOAD_BONE;
  addTube(mesh, {
    sections: [
      { at: [0, 9, -38], r: [2, 2], bone: body },
      { at: [0, 13, -31], r: [16, 11], bone: body },
      { at: [0, 17, -18], r: [25, 16], bone: body },
      { at: [0, 20, -4], r: [27.5, 18], bone: body },
      { at: [0, 23, 9], r: [23, 16], bone: body },
      { at: [0, 25, 18], r: [17, 12], bone: head },
      { at: [0, 25, 24], r: [9, 7], bone: head },
    ],
    ...{ rows: 46, sides: 60, bump: wartOf, look: skin },
  });
  // The head over the mouth, and the lower jaw under it.
  addTube(mesh, {
    sections: [
      { at: [0, 24, 6], r: [14, 9], bone: head },
      { at: [0, 24, 16], r: [21, 12], bone: head },
      { at: [0, 24, 27], r: [18.5, 10.5], bone: head },
      { at: [0, 23.5, 35], r: [12.5, 7.5], bone: head },
      { at: [0, 23, 40], r: [5, 3.5], bone: head },
      { at: [0, 23, 41], r: [0.5, 0.5], bone: head },
    ],
    ...{ rows: 26, sides: 44, below: 0.12, bump: (p) => 0.6 * wartOf(p) },
    look: (along, up, p) => (up < -0.25 ? { colour: MOUTH, roughness: 0.4 } : skin(along, up, p)),
  });
  addTube(mesh, {
    sections: [
      { at: [0, 22.5, 6], r: [14, 9], bone: head },
      { at: [0, 22.5, 16], r: [20, 9], bone: jaw },
      { at: [0, 22.3, 26], r: [17.5, 8], bone: throat },
      { at: [0, 22.3, 34], r: [12, 5], bone: jaw },
      { at: [0, 22.4, 39], r: [4.8, 2.4], bone: jaw },
      { at: [0, 22.4, 40], r: [0.5, 0.5], bone: jaw },
    ],
    ...{ rows: 22, sides: 36, above: 0.08 },
    look: (along, up, p) => (up > 0.25 ? { colour: MOUTH, roughness: 0.4 } : skin(along, up, p)),
  });
  for (const side of [1, -1] as const) {
    addEye(mesh, side);
    // The poison gland behind the eye.
    addTube(mesh, {
      sections: [
        { at: sided([14, 32, 18], side), r: [2, 1.5], bone: head },
        { at: sided([16.5, 32.5, 11], side), r: [5, 4], bone: head },
        { at: sided([20, 29.5, 1], side), r: [5, 4.4], bone: body },
        { at: sided([21.5, 26, -7], side), r: [1.5, 1.5], bone: body },
      ],
      ...{
        rows: 14,
        sides: 14,
        look: () => ({ colour: shade(mixed(SKIN, WART, 0.4), 0.95), roughness: 0.6 }),
      },
    });
    addLegs(mesh, side);
  }
  const wet = { colour: [0.72, 0.27, 0.24] as Colour, roughness: 0.25 };
  const [, y, z] = TONGUE_AT;
  addTube(mesh, {
    sections: [
      { at: [0, y, z], r: [3.4, 1.4], bone: tongue },
      { at: [0, y, z + TONGUE_MM / 2], r: [2.1, 1.2], bone: tongue },
      { at: [0, y, z + TONGUE_MM], r: [2.5, 1.5], bone: tongue },
    ],
    ...{ rows: 8, sides: 10, look: () => wet },
  });
  addBall(mesh, TONGUE_AT, [4, 2.3, 4], tip, () => wet);
}

/** A grid of warts, no two alike: how far one stands out at `p` (mm). */
function wartOf(p: Vector3): number {
  const { near, own } = wartAt(p);
  if (p.y < 13 || own < 0.35) return 0;
  const high = Math.max(0, 1 - (near / (1 + 1.5 * own)) ** 2);
  return high * (0.5 + 0.8 * own);
}

/** The nearest wart: how far off (mm), and its own number, 0 … 1. */
function wartAt({ x, y, z }: Vector3): { near: number; own: number } {
  const cell = 5;
  let [near, own] = [99, 0];
  const [cx, cz] = [Math.floor((x + 100) / cell), Math.floor((z + 100) / cell)];
  for (let i = cx - 1; i <= cx + 1; i++) {
    for (let k = cz - 1; k <= cz + 1; k++) {
      const [wx, wz] = [
        (i + 0.2 + 0.6 * hash2(i, k, 3)) * cell - 100,
        (k + 0.2 + 0.6 * hash2(i, k, 4)) * cell - 100,
      ];
      const far = Math.hypot(wx - x, wz - z);
      if (far < near) [near, own] = [far, hash2(i, k, y > 0 ? 5 : 6)];
    }
  }
  return { near, own };
}

function skin(_along: number, up: number, p: Vector3): Look {
  const { near, own } = wartAt(p);
  const blotch = hash2(Math.floor((p.x + 90) / 9), Math.floor((p.z + 90) / 11), 8);
  const base = mixed(SKIN, DARK, 0.75 * smoothstep(0.62, 0.8, blotch));
  const warty = own < 0.35 ? 0 : smoothstep(2.4, 0.8, near);
  const back = mixed(base, WART, 0.8 * warty);
  const under = smoothstep(0, -0.5, up);
  return { colour: mixed(back, BELLY, under), roughness: 0.62 };
}

/** The golden eye with its lying pupil, under a heavy brow, and the lid that shuts over it. */
function addEye(mesh: BirdMesh, side: 1 | -1): void {
  const { eye, lid } = TOAD_BONE;
  const at = sided(EYE, side);
  const own = side === 1 ? 0 : 1;
  addBall(
    mesh,
    at,
    5.4,
    eye + own,
    (way) => {
      // It looks out to its side, and a little ahead.
      const [out, on] = [way.x * side * 0.9 + way.z * 0.44, way.z * 0.9 - way.x * side * 0.44];
      if (way.y > 0.62) return { colour: shade(SKIN, 0.9), roughness: 0.6 };
      if (out < 0.35) return { colour: DARK, roughness: 0.5 };
      const pupil = Math.hypot(on / 0.5, way.y / 0.24) < 1;
      const rim = Math.hypot(on, way.y) > 0.68;
      return { colour: pupil ? BLACK : rim ? DARK : GOLD, roughness: 0.08 };
    },
    [18, 26],
  );
  addBall(mesh, at, [5.7, 5.9, 5.7], lid + own, () => ({ colour: shade(SKIN, 1.05) }), [8, 14]);
}

function addLegs(mesh: BirdMesh, side: 1 | -1): void {
  const { root, body } = TOAD_BONE;
  const barred = (along: number, up: number): Look => ({
    colour: mixed(
      mixed(SKIN, DARK, 0.7 * smoothstep(0.55, 0.8, Math.sin(along * 17) * 0.5 + 0.5)),
      BELLY,
      smoothstep(-0.3, -0.8, up),
    ),
    roughness: 0.65,
  });
  const limb = (points: readonly (readonly [At, number])[], rows: number, first: number) =>
    addTube(mesh, {
      sections: points.map(
        ([at, r], k): TubeSection => ({
          ...{ at: sided(at, side), r: [r, r * 0.92], bone: k === 0 ? first : root },
        }),
      ),
      ...{ rows, sides: 14, look: barred, across: [0.3, 0, 1], limb: true },
    });
  limb(
    [
      [[14, 20, 12], 5],
      [[23, 16, 12], 5.4],
      [[29, 11, 8], 4.4],
      [[25, 5, 18], 3.4],
      [[22, 2.4, 24], 3],
      [[21, 1.6, 27], 0.6],
    ],
    20,
    body,
  );
  limb(
    [
      [[14, 13, -26], 7],
      [[27, 14, -17], 8.4],
      [[34, 13, -4], 6.4],
      [[31, 8, -14], 5.4],
      [[26, 4, -26], 4],
      [[30, 2.6, -14], 3.4],
      [[34, 1.6, -4], 2.4],
      [[35, 1.4, -1], 0.5],
    ],
    34,
    body,
  );
  const toes = { colour: shade(SKIN, 1.1), roughness: 0.7 };
  for (let k = 0; k < 4; k++) {
    const turn = -0.75 + k * 0.55;
    addToe(mesh, [21, 1.8, 25], turn, 8.5, side, toes);
  }
  for (let k = 0; k < 5; k++) {
    addToe(mesh, [33, 1.6, -5], -0.35 + k * 0.33, [8, 11, 13, 15, 10][k] ?? 9, side, toes);
  }
}

/** A toe out from a foot at `from`; `turn` from straight ahead to its own side. */
function addToe(
  mesh: BirdMesh,
  from: At,
  turn: number,
  longMm: number,
  side: 1 | -1,
  look: Look,
): void {
  const on = (share: number): At =>
    sided(
      [
        from[0] + Math.sin(turn) * longMm * share,
        from[1] - share * 0.7,
        from[2] + Math.cos(turn) * longMm * share,
      ],
      side,
    );
  const bone = TOAD_BONE.root;
  addTube(mesh, {
    sections: [
      { at: on(0), r: [1.5, 1.2], bone },
      { at: on(0.55), r: [1, 0.9], bone },
      { at: on(0.92), r: [1.2, 0.9], bone },
      { at: on(1), r: [0.2, 0.2], bone },
    ],
    ...{ rows: 6, sides: 7, look: () => look, across: [1, 0, 0.2] },
  });
}
