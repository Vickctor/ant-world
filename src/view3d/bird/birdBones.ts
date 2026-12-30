import { Matrix4, Quaternion, Vector3 } from '../gfx/three';

/**
 * The robin's measures and bones (MV-01, ADR-0170), mm. The bird faces +z with +y up, so its left
 * is +x. The body's own space has its middle at the hips; the spine, the head and the wings are
 * given in it, with the body level.
 */
export const BIRD = {
  /**
   * The neck bone, and the head's middle; drawn nodding by `nod` (radians), as the head is held
   * level over a body that stands upright: standing at ease folds no skin.
   */
  neck: [0, 18, 26],
  head: [0, 23.4, 39.6],
  nod: 0.52,
  /** The beak's tip, the jaw's joint and the left eye, from the head's middle, with it level. */
  beakTip: [0, -1.6, 22],
  jaw: [0, -1.4, 10.5],
  eye: [10.2, 2.6, 5],
  /** The left leg's joint on the body, its two bones, and where the foot stands. */
  legJoint: [8.5, -5, -1],
  tibiaMm: 20,
  tarsusMm: 25,
  footX: 8,
  /** The left wing's shoulder, and the tail's root. */
  shoulder: [15, 14, 13],
  tailRoot: [0, 8.5, -29],
} as const;

export const PRIMARIES = 9;
export const SECONDARIES = 6;
export const TERTIALS = 3;
/** A wing's flight feathers, from the outermost to the one next to the back. */
export const WING_FEATHERS = PRIMARIES + SECONDARIES + TERTIALS;
export const TAIL_FEATHERS = 10;

/** The bones' places in the skeleton. Those from `jaw` on carry shapes drawn in their own space. */
export const BONE = {
  body: 0,
  neck: 1,
  head: 2,
  jaw: 3,
  /** Left, then right. */
  lid: 4,
  tibia: 6,
  tarsus: 8,
  foot: 10,
  /** The left wing's feathers, then the right one's, then the tail's from left to right. */
  wing: 12,
  tail: 12 + 2 * WING_FEATHERS,
} as const;
export const BONES = BONE.tail + TAIL_FEATHERS;

/** A flight feather: how long and wide it is, and where it is with the wing folded and spread. */
export interface FlightFeather {
  readonly lengthMm: number;
  readonly widthMm: number;
  readonly folded: FeatherPlace;
  readonly spread: FeatherPlace;
}

/** A feather's root, and its turn: it points along −z with its upper side to +y. */
export interface FeatherPlace {
  readonly at: Vector3;
  readonly turn: Quaternion;
}

/** The head as the body's skin is drawn: from its own space to the body's. */
export function drawnHead(): Matrix4 {
  const nod = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), BIRD.nod);
  return new Matrix4().compose(new Vector3(...BIRD.head), nod, new Vector3(1, 1, 1));
}

/** The neck's bone, the same way: it takes `NECK_TURNS` of the head's turn. */
export function drawnNeck(): Matrix4 {
  const nod = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), BIRD.nod * NECK_TURNS);
  const at = new Vector3(...BIRD.neck).lerp(new Vector3(...BIRD.head), NECK_FOLLOWS);
  return new Matrix4().compose(at, nod, new Vector3(1, 1, 1));
}

/** How much of the head's turn and of its way the middle of the neck goes along with. */
export const NECK_TURNS = 0.45;
export const NECK_FOLLOWS = 0.12;

/** The left wing's feathers in the body's space; the right one mirrors them. */
export function wingFeathers(): readonly FlightFeather[] {
  return Array.from({ length: WING_FEATHERS }, (_, k) => {
    if (k < PRIMARIES) return primary(k);
    return k < PRIMARIES + SECONDARIES ? secondary(k - PRIMARIES) : tertial(k - WING_FEATHERS + 3);
  });
}

/** `k` 0 is the outermost: with the wing spread it points out, the rest fan back from it. */
function primary(k: number): FlightFeather {
  const lengthMm = 46 + 10 * Math.sin((Math.PI * (k + 1.2)) / (PRIMARIES + 1));
  return {
    lengthMm,
    widthMm: 8.5,
    folded: placed(
      [20.2 + 0.1 * k, 4.5 + 0.5 * k, 8 - 0.4 * k],
      [6, 9 + 0.35 * k, -46],
      [1, 0.35, 0],
    ),
    spread: fanned(46 - 1.9 * k, 1 + 0.6 * k, 82 - 7.2 * k),
  };
}

function secondary(k: number): FlightFeather {
  return {
    lengthMm: 41 - 0.7 * k,
    widthMm: 10,
    folded: placed(
      [21.8 + 0.1 * k, 8.5 + 1.05 * k, 6.5],
      [13 - 0.5 * k, 11 + 1.2 * k, -30],
      [1, 0.45 + 0.1 * k, 0],
    ),
    spread: fanned(28 - 3.7 * k, 5.5 - 0.9 * k, 20 - 3 * k),
  };
}

function tertial(k: number): FlightFeather {
  return {
    lengthMm: 32 - 3.5 * k,
    widthMm: 11,
    folded: placed(
      [20.6 - 2.3 * k, 14.6 + 1.4 * k, 4],
      [13 - 2.5 * k, 16 + 1.4 * k, -24],
      [1, 0.7 + 0.25 * k, 0],
    ),
    spread: fanned(6.5 - 3.2 * k, 0, 2 - 2 * k),
  };
}

/** Out along the spread arm by `outMm`, `aheadMm` before the shoulder, `deg` out from straight back. */
function fanned(outMm: number, aheadMm: number, deg: number): FeatherPlace {
  const [x, y, z] = BIRD.shoulder;
  const angle = (deg * Math.PI) / 180;
  const at: Triple = [x + outMm, y, z + aheadMm];
  const tip: Triple = [at[0] + Math.sin(angle), y, at[2] - Math.cos(angle)];
  return placed(at, tip, [0, 1, 0]);
}

type Triple = readonly [number, number, number];

function placed(at: Triple, tip: Triple, up: Triple): FeatherPlace {
  const root = new Vector3(...at);
  return { at: root, turn: pointing(new Vector3(...tip).sub(root), new Vector3(...up)) };
}

/** The turn that lays a feather along `along`, its upper side towards `up`. */
export function pointing(along: Vector3, up: Vector3): Quaternion {
  const z = along.clone().normalize().negate();
  const x = up.clone().cross(z).normalize();
  const y = z.clone().cross(x);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
}
