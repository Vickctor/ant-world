import type { BirdMesh } from '../bird/BirdMesh';
import { type Colour, mixed, shade } from '../bird/plumage';
import { smoothstep } from '../shapes/noise';
import type { AnimalShape } from './AnimalView';
import { addCoat, towards } from './coat';
import { type At, addBall, addTube, type Look, sided, type TubeShape } from './tube';

export const HEDGEHOG_BONE = {
  root: 0,
  body: 1,
  head: 2,
  nose: 3,
  /** The fore legs left and right, then the hind ones. */
  leg: 4,
  lid: 8,
} as const;
const EYE: At = [13.5, 41, 79];
const FORE: At = [27, 26, 38];
const HIND: At = [30, 26, -48];

const FUR: Colour = [0.2, 0.125, 0.07];
const FACE: Colour = [0.115, 0.066, 0.035];
const PALE: Colour = [0.4, 0.29, 0.18];
const CREAM: Colour = [0.55, 0.43, 0.27];
const BAND: Colour = [0.055, 0.032, 0.018];
const BLACK: Colour = [0.007, 0.005, 0.004];

const { body, head, nose, leg, lid } = HEDGEHOG_BONE;

const BODY: TubeShape = {
  sections: [
    { at: [0, 38, -94], r: [1, 1], bone: body },
    { at: [0, 40, -84], r: [32, 26], bone: body },
    { at: [0, 46, -58], r: [54, 41], bone: body },
    { at: [0, 50, -20], r: [63, 48], bone: body },
    { at: [0, 49, 20], r: [57, 44], bone: body },
    { at: [0, 45, 50], r: [38, 32], bone: body },
    { at: [0, 43, 62], r: [20, 19], bone: body },
  ],
  ...{ rows: 28, sides: 36, below: 0.62 },
  look: (_, up) => ({ colour: up > 0 ? BAND : FUR, roughness: 0.9 }),
};
const HEAD: TubeShape = {
  sections: [
    { at: [0, 41, 50], r: [27, 24], bone: head },
    { at: [0, 39, 64], r: [23, 20], bone: head },
    { at: [0, 34, 80], r: [15, 13.5], bone: head },
    { at: [0, 29, 94], r: [7.6, 7], bone: nose },
    { at: [0, 26.5, 103], r: [4.6, 4.4], bone: nose },
    { at: [0, 26, 106], r: [0.5, 0.5], bone: nose },
  ],
  ...{ rows: 22, sides: 24, look: face },
};

/** The northern white-breasted hedgehog (Erinaceus roumanicus), 200 mm, in its spines. */
export const HEDGEHOG_SHAPE: AnimalShape = {
  name: 'Hedgehog',
  bones: [
    { parent: -1, at: [0, 0, 0] },
    { parent: 0, at: [0, 30, -10] },
    { parent: 1, at: [0, 42, 50] },
    { parent: 2, at: [0, 31, 86] },
    { parent: 0, at: FORE },
    { parent: 0, at: sided(FORE, -1) },
    { parent: 0, at: HIND },
    { parent: 0, at: sided(HIND, -1) },
    { parent: 2, at: EYE },
    { parent: 2, at: sided(EYE, -1) },
  ],
  draw,
  ...{ roundMm: 260, clickMm: 95, middleMm: 45, shadow: 3.2 },
};

function draw(mesh: BirdMesh): void {
  addTube(mesh, BODY);
  addTube(mesh, HEAD);
  addCoat(mesh, BODY, {
    ...{ count: 2_300, seed: 71, mm: [23, 0.85], lies: 0.42, soft: 0.45, wild: 0.75 },
    spines: true,
    swept: (along) => towards(0, 0.35, -1 + 0.4 * along)(),
    colours: () => [CREAM, BAND, CREAM],
    grows: (along, up) => up > -0.12 && along < 0.97,
  });
  // The long coarse fur of its skirt, then the short fur of its face.
  addCoat(mesh, BODY, {
    ...{ count: 1_500, seed: 72, mm: [15, 0.7], lies: 0.6, soft: 0.7, wild: 0.5 },
    swept: towards(0, -1, -0.45),
    colours: () => [shade(FUR, 0.8), FUR, PALE],
    grows: (_, up) => up <= 0.02 && up > -0.8,
  });
  addCoat(mesh, HEAD, {
    ...{ count: 900, seed: 73, mm: [7, 0.5], lies: 0.78, soft: 0.8, wild: 0.35 },
    swept: towards(0, 0.1, -1),
    colours: (along, up) => {
      const { colour } = face(along, up);
      return [shade(colour, 0.8), colour, shade(colour, 1.35)];
    },
    grows: (along) => along < 0.74,
  });
  addBall(mesh, [0, 26.5, 105], [4.4, 3.9, 3.6], nose, () => ({ colour: BLACK, roughness: 0.22 }));
  for (const side of [1, -1] as const) addSide(mesh, side);
}

/** Dark round the eyes and down the nose, paler on the cheeks and the breast. */
function face(along: number, up: number): Look {
  const mask = smoothstep(0.35, 0.62, along) * smoothstep(-0.35, 0.1, up);
  const cheek = mixed(FUR, PALE, smoothstep(0.1, -0.5, up));
  return { colour: mixed(cheek, FACE, mask), roughness: 0.88 };
}

function addSide(mesh: BirdMesh, side: 1 | -1): void {
  const own = side === 1 ? 0 : 1;
  const at = sided(EYE, side);
  addBall(mesh, at, 3.7, head, () => ({ colour: BLACK, roughness: 0.06 }), [10, 14]);
  addBall(mesh, at, 4, lid + own, () => ({ colour: FACE, roughness: 0.8 }));
  addTube(mesh, {
    sections: [
      { at: sided([19, 51, 67], side), r: [7, 2], bone: head },
      { at: sided([22, 58, 67], side), r: [7.5, 1.7], bone: head },
      { at: sided([23, 64, 66], side), r: [4.5, 1.2], bone: head },
      { at: sided([23, 66, 66], side), r: [0.3, 0.3], bone: head },
    ],
    ...{ rows: 8, sides: 12, look: () => ({ colour: shade(FUR, 0.85), roughness: 0.8 }) },
  });
  addLeg(mesh, side, leg + own, FORE, 4);
  addLeg(mesh, side, leg + 2 + own, HIND, 9);
}

function addLeg(mesh: BirdMesh, side: 1 | -1, bone: number, [x, y, z]: At, longMm: number): void {
  const look = () => ({ colour: shade(FUR, 0.7), roughness: 0.85 });
  addTube(mesh, {
    sections: [
      { at: sided([x, y, z], side), r: [11, 11], bone },
      { at: sided([x + 1, y - 11, z + 2], side), r: [8.5, 8.5], bone },
      { at: sided([x + 1, 6, z + 1], side), r: [6, 6], bone },
      { at: sided([x + 1, 3.4, z + 6 + longMm], side), r: [6.5, 3.2], bone },
      { at: sided([x + 1, 2.6, z + 11 + longMm], side), r: [4, 2], bone },
      { at: sided([x + 1, 2.4, z + 12.5 + longMm], side), r: [0.4, 0.4], bone },
    ],
    ...{ rows: 16, sides: 12, look },
  });
  for (let k = 0; k < 5; k++) {
    const off = (k - 2) * 2.3;
    const [cx, cz] = [x + 1 + off, z + 10 + longMm - Math.abs(off) * 0.5];
    addTube(mesh, {
      sections: [
        { at: sided([cx, 3, cz], side), r: [1.1, 1.1], bone },
        { at: sided([cx + off * 0.2, 2.6, cz + 4], side), r: [0.75, 0.75], bone },
        { at: sided([cx + off * 0.3, 0.8, cz + 7], side), r: [0.1, 0.1], bone },
      ],
      ...{ rows: 4, sides: 5, look: () => ({ colour: PALE, roughness: 0.4 }) },
    });
  }
}
