import type { BirdMesh } from '../bird/BirdMesh';
import { type Colour, mixed, shade } from '../bird/plumage';
import type { Vector3 } from '../gfx/three';
import { hash2, noise2, smoothstep } from '../shapes/noise';
import type { AnimalShape } from './AnimalView';
import { type At, addBall, addTube, type Look, sided, type TubeSection } from './tube';

/** The lizard's bones; its hips are the root, the tail runs back from them. */
export const LIZARD_BONE = {
  root: 0,
  chest: 1,
  head: 2,
  jaw: 3,
  tail: 4,
  /** Left and right: the fore legs, then the hind ones. */
  leg: 10,
  lid: 14,
} as const;
export const TAIL_BONES = 6;
const EYE: At = [5, 13.4, 59];
const FORE: At = [6.5, 7.5, 37];
const HIND: At = [6, 7.5, 1];

const BROWN: Colour = [0.19, 0.115, 0.055];
const DARK: Colour = [0.035, 0.024, 0.014];
const PALE: Colour = [0.46, 0.4, 0.26];
const GREEN: Colour = [0.13, 0.19, 0.045];
const BELLY: Colour = [0.4, 0.43, 0.2];
const BLACK: Colour = [0.006, 0.005, 0.004];

/** The sand lizard (Lacerta agilis), a male in spring: 75 mm and as much again and more of tail. */
export const LIZARD_SHAPE: AnimalShape = {
  name: 'Lizard',
  bones: [
    { parent: -1, at: [0, 8, 0] },
    { parent: 0, at: [0, 8, 24] },
    { parent: 1, at: [0, 9.5, 47] },
    { parent: 2, at: [0, 9, 51] },
    ...Array.from({ length: TAIL_BONES }, (_, k) => ({
      ...{ parent: k === 0 ? 0 : 3 + k, at: [0, 7.6 - k * 0.7, -6 - k * 18] as const },
    })),
    { parent: 1, at: FORE },
    { parent: 1, at: sided(FORE, -1) },
    { parent: 0, at: HIND },
    { parent: 0, at: sided(HIND, -1) },
    { parent: 2, at: EYE },
    { parent: 2, at: sided(EYE, -1) },
  ],
  draw,
  ...{ roundMm: 240, clickMm: 40, middleMm: 9, shadow: 1 },
};

function draw(mesh: BirdMesh): void {
  const { root, chest, head, jaw, tail, lid } = LIZARD_BONE;
  const tailAt = (k: number): TubeSection => {
    const thin = 1 - k / TAIL_BONES;
    return {
      at: [0, 7.6 - k * 0.7, -6 - k * 18],
      r: [0.5 + 4.9 * thin ** 1.15, 0.5 + 4.7 * thin ** 1.15],
      bone: Math.min(tail + TAIL_BONES - 1, tail + k),
    };
  };
  const tails = Array.from({ length: TAIL_BONES + 1 }, (_, k) => tailAt(TAIL_BONES - k));
  addTube(mesh, {
    sections: [
      { at: [0, 3.2, -118], r: [0.1, 0.1], bone: tail + TAIL_BONES - 1 },
      ...tails,
      { at: [0, 7.6, 6], r: [8, 5.6], bone: root },
      { at: [0, 7.8, 20], r: [10.2, 6.6], bone: chest },
      { at: [0, 8, 34], r: [8.8, 6.2], bone: chest },
      { at: [0, 9, 44], r: [6.6, 5.6], bone: chest },
      { at: [0, 10, 51], r: [7, 5.6], bone: head },
      { at: [0, 10.4, 58], r: [5, 4], bone: head },
    ],
    ...{ rows: 150, sides: 30, below: 0.85, look: skin },
  });
  addTube(mesh, {
    sections: [
      { at: [0, 10.2, 48], r: [6, 5], bone: head },
      { at: [0, 10.6, 55], r: [6.9, 5.4], bone: head },
      { at: [0, 10.4, 62], r: [5.2, 4.4], bone: head },
      { at: [0, 10, 68], r: [3.3, 2.8], bone: head },
      { at: [0, 9.8, 71.5], r: [1.6, 1.4], bone: head },
      { at: [0, 9.8, 72.2], r: [0.2, 0.2], bone: head },
    ],
    ...{ rows: 24, sides: 24, below: 0.15, look: crown },
  });
  addTube(mesh, {
    sections: [
      { at: [0, 9.2, 48], r: [6, 3.6], bone: head },
      { at: [0, 9.2, 55], r: [6.4, 3.4], bone: jaw },
      { at: [0, 9.2, 62], r: [4.9, 2.6], bone: jaw },
      { at: [0, 9.2, 69], r: [2.5, 1.5], bone: jaw },
      { at: [0, 9.2, 71], r: [0.2, 0.2], bone: jaw },
    ],
    ...{ rows: 16, sides: 20, above: 0.1 },
    look: (_, up) =>
      up > 0.2 ? { colour: [0.5, 0.2, 0.19], roughness: 0.4 } : { colour: shade(BELLY, 1.1) },
  });
  for (const side of [1, -1] as const) {
    const own = side === 1 ? 0 : 1;
    const at = sided(EYE, side);
    addBall(mesh, at, 1.75, head, (way) => {
      const out = way.x * side;
      const ring = Math.hypot(way.y, way.z);
      if (out < 0.2 || ring > 0.86) return { colour: DARK, roughness: 0.5 };
      return { colour: ring > 0.62 ? [0.4, 0.2, 0.05] : BLACK, roughness: 0.07 };
    });
    addBall(mesh, at, 1.95, lid + own, () => ({ colour: shade(BROWN, 1.2) }));
    addLeg(mesh, side, own, true);
    addLeg(mesh, side, own, false);
  }
}

/** A row of dark spots with pale hearts along the back, green sides, a pale belly. */
function skin(along: number, up: number, p: Vector3): Look {
  const onTail = smoothstep(0, -40, p.z);
  // The spots stand in rows: down the middle, and along each side.
  const row = Math.abs(up) > 0.93 ? 0 : Math.sign(p.x) * (up > 0.45 ? 1 : 2);
  const place = p.z / 8.5 + row * 0.37;
  const from = place - Math.floor(place) - 0.5;
  const middle = row === 0 ? 1 : Math.abs(row) === 1 ? 0.7 : 0.18;
  const size = 0.3 + 0.14 * hash2(Math.floor(place), row, 12);
  const spot = Math.hypot(from / size, (up - middle) / 0.24);
  const dark = smoothstep(1.05, 0.8, spot) * (1 - 0.6 * onTail);
  const heart = smoothstep(0.4, 0.22, spot) * (row === 0 ? 0 : 1) * (1 - onTail);
  const stripe = smoothstep(0.09, 0.03, Math.abs(up - 0.84)) * 0.5;
  const grain = 0.86 + 0.28 * noise2(p.x * 0.9 + along * 70, p.z * 0.9, 5);
  const green = smoothstep(0.55, 0.35, up) * (1 - onTail);
  const side = mixed(mixed(BROWN, PALE, stripe), GREEN, green);
  const back = mixed(mixed(side, DARK, 0.85 * dark), PALE, heart);
  return {
    colour: shade(mixed(back, BELLY, smoothstep(-0.25, -0.6, up)), grain),
    roughness: 0.5,
  };
}

function crown(_along: number, up: number, p: Vector3): Look {
  const plates = 0.85 + 0.3 * hash2(Math.floor(p.z / 4.2), Math.floor((p.x + 40) / 3.4), 7);
  const green = smoothstep(0.35, -0.05, up);
  return { colour: shade(mixed(BROWN, GREEN, green), plates), roughness: 0.42 };
}

function addLeg(mesh: BirdMesh, side: 1 | -1, own: 0 | 1, fore: boolean): void {
  const bone = LIZARD_BONE.leg + (fore ? 0 : 2) + own;
  const look = (_: number, up: number): Look => ({
    colour: mixed(mixed(BROWN, GREEN, 0.45), BELLY, smoothstep(-0.3, -0.8, up)),
    roughness: 0.55,
  });
  const points: readonly (readonly [At, number])[] = fore
    ? [
        [[5, 7.6, 37], 2.6],
        [[11, 8.6, 34], 2.6],
        [[16, 8, 32], 2.1],
        [[18, 3.6, 37], 1.6],
        [[18.5, 1.2, 40], 1.5],
        [[18.5, 1, 41.5], 0.2],
      ]
    : [
        [[4.5, 7.6, 1], 3.4],
        [[12, 9, 5], 3.5],
        [[18.5, 8, 7], 2.6],
        [[21, 4, -1], 1.9],
        [[22.5, 1.4, -6], 1.7],
        [[23, 1, -8], 0.2],
      ];
  addTube(mesh, {
    sections: points.map(([at, r]) => ({ at: sided(at, side), r: [r, r] as const, bone })),
    ...{ rows: 18, sides: 10, look, across: [0, 0, 1], limb: true },
  });
  const from: At = fore ? [18.5, 1.2, 40] : [22.5, 1.4, -6];
  const longs = fore ? [4.5, 6.5, 7, 6, 4] : [5, 8, 11, 13, 7];
  longs.forEach((long, k) => {
    const turn = (fore ? -0.7 : -0.2) + k * 0.42;
    const on = (share: number): At =>
      sided(
        [
          from[0] + Math.sin(turn) * long * share,
          from[1] + 0.5 * Math.sin(share * Math.PI) - 0.8 * share,
          from[2] + Math.cos(turn) * long * share,
        ],
        side,
      );
    addTube(mesh, {
      sections: [
        { at: on(0), r: [0.8, 0.8], bone },
        { at: on(0.6), r: [0.55, 0.55], bone },
        { at: on(1), r: [0.1, 0.1], bone },
      ],
      ...{ rows: 5, sides: 5, look: () => ({ colour: shade(BROWN, 0.8) }), across: [1, 0, 0.2] },
    });
  });
}
