import { type BufferGeometry, Color, Matrix4, Quaternion, Vector3 } from '../gfx/three';
import type { MeshDetail } from '../shapes/SurfaceMesh';
import { ANT_LOOKS, ANT_PARTS } from './antColors';
import {
  type AntPart,
  buildAntParts,
  buildWingStub,
  LEG_LENGTHS,
  LEG_PAIRS,
  type LegPair,
} from './antParts';
import type { AntRest, Point } from './antRest';
import { type AntBone, boneIndex } from './antRig';
import { type SculptPart, sculpted, sculptOf } from './antSculpt';
import { type CrowdMeshData, CrowdMeshWriter } from './crowdMesh';

/** How large the parts are on an ant (times `antParts.ts`), and where they sit. */
export interface AntBuild {
  readonly mesosoma: Point;
  /** From the mesosoma's joint (mm). */
  readonly mesosomaAt: Point;
  readonly head: number;
  /** From the head's joint (mm), and how far it is tipped down (radians). */
  readonly headAt: Point;
  readonly headTip: number;
  readonly gaster: Point;
  readonly gasterTip: number;
  /** The limbs' thickness; their lengths follow from the joints. */
  readonly limbs: number;
  /** The stumps where a queen shed her wings. */
  readonly wingStubs: boolean;
}

interface WingStub {
  readonly size: number;
  /** How far it lies down the thorax's side (radians). */
  readonly tilt: number;
  readonly at: Point;
}

/** The levels of detail, nearest first (docs/ASSETS.md): hairy, whole, middle, far. */
export const ANT_DETAILS: readonly MeshDetail[] = [
  { rows: 0.8, cols: 0.8, minRows: 4, minCols: 6, hairs: true },
  { rows: 0.36, cols: 0.4, minRows: 4, minCols: 5, hairs: false },
  { rows: 0.13, cols: 0.2, minRows: 2, minCols: 3, hairs: false },
  { rows: 0.06, cols: 0.11, minRows: 1, minCols: 3, hairs: false },
];

/** From this level on the smallest joints are left out. */
const PLAIN_LEVEL = 3;
const SIDES = ['L', 'R'] as const;
type Side = (typeof SIDES)[number];
/** The ankle: this far along from the knee to the foot, and bent in and down (of the way). */
const ANKLE = { along: 0.6, inwards: 0.05, down: 0.06 } as const;
/** How far into the thorax the coxa reaches from its joint (towards the middle). */
const COXA_SUNK = 0.55;
/** The sole is put on its place in this many rounds, each closer. */
const SOLE_ROUNDS = 6;
/** Lengths of the antenna's parts in `antParts.ts`. */
const SCAPE_MM = 0.92;
const FUNICULUS_MM = 1.35;
/** On the head's own scale: where the jaws and the antennae grow. */
const JAW_AT: Point = [0.13, -0.18, 0.8];
const SCAPE_AT: Point = [0.15, 0.12, 0.62];
/** Where a queen's wings broke off, on the thorax's own scale: the fore wing's, the hind wing's. */
const STUBS: readonly WingStub[] = [
  { size: 1, tilt: 0.5, at: [0.2, 0.245, 0.14] },
  { size: 0.75, tilt: 0.5, at: [0.2, 0.245, -0.36] },
];
/** On the film's plates, lower down the sides. */
const SCULPT_STUBS: readonly WingStub[] = [
  { size: 0.72, tilt: 0.95, at: [0.195, 0.19, 0.08] },
  { size: 0.5, tilt: 0.95, at: [0.17, 0.12, -0.3] },
];
const UP = new Vector3(0, 1, 0);
const TABLE_COLORS = ANT_PARTS.map((part) => {
  const { r, g, b } = new Color(ANT_LOOKS.lasiusNigerWorker[part]);
  return [r, g, b] as const;
});

/**
 * The realistic ant on the game's skeleton (MR-03): every part of `antParts.ts` is put on its
 * bone in the rest pose, the limbs stretched between the joints, so the baked clips move it as
 * they moved the model they were made with.
 */
export function buildAntMesh(rest: AntRest, build: AntBuild, level: number): CrowdMeshData {
  const detail = ANT_DETAILS[Math.min(level, ANT_DETAILS.length - 1)] as MeshDetail;
  return new AntAssembler(rest, build, detail, level >= PLAIN_LEVEL, level).assemble();
}

class AntAssembler {
  readonly #out = new CrowdMeshWriter((part) => TABLE_COLORS[part] ?? [1, 1, 1]);
  readonly #parts: ReadonlyMap<AntPart, BufferGeometry>;
  readonly #rest: AntRest;
  readonly #build: AntBuild;
  readonly #detail: MeshDetail;
  readonly #plain: boolean;

  readonly #level: number;

  constructor(rest: AntRest, build: AntBuild, detail: MeshDetail, plain: boolean, level: number) {
    this.#level = level;
    this.#rest = rest;
    this.#build = build;
    this.#detail = detail;
    this.#plain = plain;
    this.#parts = buildAntParts(detail);
  }

  assemble(): CrowdMeshData {
    const { mesosoma, mesosomaAt, gaster, gasterTip, wingStubs } = this.#build;
    const { joints } = this.#rest;
    this.#body('mesosoma', 'mesosoma', placed(joints.mesosoma, mesosomaAt, 0, mesosoma));
    this.#body('gaster', 'gaster', placed(joints.gaster, [0, 0, 0], gasterTip, gaster));
    const head = this.#head();
    for (const side of SIDES) {
      this.#face(head, side);
      for (const pair of LEG_PAIRS) this.#leg(pair, side);
      if (wingStubs) this.#wingStubs(side);
    }
    for (const geometry of this.#parts.values()) geometry.dispose();
    return this.#out.finish();
  }

  #sculpt(parts: readonly SculptPart[], bone: AntBone, at: Matrix4): boolean {
    if (!sculpted()) return false;
    for (const part of parts) {
      const geometry = sculptOf(part, this.#level);
      if (geometry) this.#out.add(geometry, at, boneIndex(bone));
      geometry?.dispose();
    }
    return true;
  }

  #body(part: AntPart, bone: AntBone, at: Matrix4): void {
    if (part === 'mesosoma' && this.#sculpt(['mesosoma'], bone, at)) return;
    if (part === 'head' && this.#sculpt(['head'], bone, at)) return;
    if (part === 'gaster' && this.#sculpt(['petiole', 'gaster'], bone, at)) return;
    const geometry = this.#parts.get(part);
    if (geometry) this.#out.add(geometry, at, boneIndex(bone));
  }

  #head(): Matrix4 {
    const { head, headAt, headTip } = this.#build;
    const at = placed(this.#rest.joints.head, headAt, headTip, [head, head, head]);
    this.#body('head', 'head', at);
    return at;
  }

  /** The jaw and the antenna of one side; `head` places the head's own scale. */
  #face(head: Matrix4, side: Side): void {
    const sign = side === 'L' ? 1 : -1;
    if (sculpted()) {
      const at = new Matrix4().makeRotationY(-0.12 * sign);
      at.setPosition(0.156 * sign, -0.12, 0.79);
      this.#sculpt(
        [side === 'L' ? 'mandible.L' : 'mandible.R'],
        `mandible.${side}`,
        at.premultiply(head),
      );
    } else if (!this.#plain) {
      // The right jaw is the left one turned over, not mirrored: its faces stay outside.
      const jaw = new Matrix4().makeRotationFromQuaternion(
        new Quaternion()
          .setFromAxisAngle(UP, -0.08 * sign)
          .multiply(
            new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), sign < 0 ? Math.PI : 0),
          ),
      );
      jaw.setPosition(JAW_AT[0] * sign, JAW_AT[1], JAW_AT[2]);
      this.#body('mandible', `mandible.${side}`, jaw.premultiply(head));
    }
    // The antenna grows out of the head, wherever the model it was animated with had it.
    const [sx, sy, sz] = sculpted() ? [0.17, 0.18, 0.695] : SCAPE_AT;
    const root = new Vector3(sx * sign, sy, sz).applyMatrix4(head);
    const elbow = new Vector3(...this.#rest.joints[`antenna_funiculus.${side}`]);
    const tip = new Vector3(...this.#rest.tips[`antenna_funiculus.${side}`]);
    this.#limb('scape', `antenna_scape.${side}`, root, elbow, SCAPE_MM);
    this.#limb('funiculus', `antenna_funiculus.${side}`, elbow, tip, FUNICULUS_MM);
  }

  #leg(pair: LegPair, side: Side): void {
    const { joints, tips } = this.#rest;
    const at = (point: Point) => new Vector3(...point);
    const hip = at(joints[`leg_${pair}_coxa.${side}`]);
    // The coxa starts inside the thorax, wherever the joint it turns on is.
    const middle = this.#build.mesosomaAt[1] + joints.mesosoma[1];
    hip.lerp(new Vector3(0, middle, hip.z), COXA_SUNK);
    const trochanter = at(joints[`leg_${pair}_femur.${side}`]);
    const knee = at(joints[`leg_${pair}_tibia.${side}`]);
    const foot = at(tips[`leg_${pair}_tibia.${side}`]);
    const size = LEG_LENGTHS[pair];
    this.#limb(`${pair}_coxa`, `leg_${pair}_coxa.${side}`, hip, trochanter, size.coxa);
    this.#limb(`${pair}_femur`, `leg_${pair}_femur.${side}`, trochanter, knee, size.femur);
    const shin: AntBone = `leg_${pair}_tibia.${side}`;
    if (this.#plain) {
      this.#stand(`${pair}_tibia`, shin, knee, foot, size.tibia);
      return;
    }
    const way = foot.distanceTo(knee);
    const ankle = knee.clone().lerp(foot, ANKLE.along);
    const inwards = new Vector3(hip.x - foot.x, 0, hip.z - foot.z).normalize();
    ankle.addScaledVector(inwards, ANKLE.inwards * way);
    ankle.y -= ANKLE.down * way;
    this.#limb(`${pair}_tibia`, shin, knee, ankle, size.tibia);
    this.#stand(`${pair}_tarsus`, shin, ankle, foot, size.tarsus);
  }

  /** Lays a leg's last part so that its lowest point, not its middle line, is on `foot`. */
  #stand(part: AntPart, bone: AntBone, from: Vector3, foot: Vector3, lengthMm: number): void {
    const geometry = this.#parts.get(part);
    if (!geometry) return;
    const to = foot.clone();
    for (let i = 0; i < SOLE_ROUNDS; i++) {
      const sole = lowestOf(geometry, this.#along(from, to, lengthMm));
      to.add(foot).sub(sole);
    }
    this.#limb(part, bone, from, to, lengthMm);
  }

  /** Lays a limb's part from one joint to the next. */
  #limb(part: AntPart, bone: AntBone, from: Vector3, to: Vector3, lengthMm: number): void {
    this.#body(part, bone, this.#along(from, to, lengthMm));
  }

  /** A limb's place from one joint to the next, its top turned up. */
  #along(from: Vector3, to: Vector3, lengthMm: number): Matrix4 {
    const z = to.clone().sub(from);
    const long = z.length() / lengthMm;
    z.normalize();
    const x = new Vector3().crossVectors(UP, z);
    if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
    x.normalize();
    const y = new Vector3().crossVectors(z, x);
    const thick = this.#build.limbs;
    const at = new Matrix4().makeBasis(x, y, z).scale(new Vector3(thick, thick, long));
    return at.setPosition(from);
  }

  #wingStubs(side: Side): void {
    const sign = side === 'L' ? 1 : -1;
    const [wide, high, long] = this.#build.mesosoma;
    const [x, y, z] = this.#rest.joints.mesosoma;
    const [, dy, dz] = this.#build.mesosomaAt;
    for (const { size, tilt, at: seat } of sculpted() ? SCULPT_STUBS : STUBS) {
      const stub = buildWingStub(this.#detail);
      const at = new Matrix4().makeRotationZ(-tilt * sign);
      at.scale(new Vector3(wide * size, high * size, long * size));
      const [out, up, along] = seat;
      at.setPosition(x + out * wide * sign, y + dy + up * high, z + dz + along * long);
      this.#out.add(stub, at, boneIndex('mesosoma'));
      stub.dispose();
    }
  }
}

/** The lowest point of a part placed by `at`. */
function lowestOf(geometry: BufferGeometry, at: Matrix4): Vector3 {
  const position = geometry.getAttribute('position');
  const lowest = new Vector3(0, Number.POSITIVE_INFINITY, 0);
  const v = new Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).applyMatrix4(at);
    if (v.y < lowest.y) lowest.copy(v);
  }
  return lowest;
}

/** A part at `joint` + `offset`, tipped forward by `tip`, `scale` times its size. */
function placed(joint: Point, offset: Point, tip: number, scale: Point): Matrix4 {
  return new Matrix4()
    .makeRotationX(tip)
    .scale(new Vector3(...scale))
    .setPosition(joint[0] + offset[0], joint[1] + offset[1], joint[2] + offset[2]);
}
