import { type AntPart, LEG_LENGTHS, LEG_PAIRS, type LegPair } from '../crowd/antParts';
import { Matrix4, Quaternion, Vector3 } from '../gfx/three';
import type { PathPlace } from './AntPath';
import { dropOnto } from './stage';

/** Takes one part's place in the world. The matrix is reused: copy it. */
export type PartSink = (part: AntPart, matrix: Matrix4) => void;

export interface AntStance {
  readonly place: PathPlace;
  /** Distance walked (mm): drives the gait, so the feet do not slide. */
  readonly walked: number;
  readonly walking: boolean;
  /** Seconds, for the antennae and the breathing. */
  readonly time: number;
  /** A number of its own for each ant, so they do not move in step. */
  readonly phase: number;
  readonly scale: number;
  readonly queen: boolean;
}

const BODY_HEIGHT = 0.98;
const STRIDE = 2.5;
const DUTY = 0.62;
const LIFT = 0.34;
/** Hip joints on the left side of the mesosoma, and the feet's resting places on the ground. */
const HIPS: Readonly<Record<LegPair, Vector3>> = {
  front: new Vector3(0.2, -0.08, 0.46),
  mid: new Vector3(0.21, -0.15, 0.04),
  hind: new Vector3(0.18, -0.16, -0.32),
};
const FEET: Readonly<Record<LegPair, Vector3>> = {
  front: new Vector3(1.35, 0, 1.75),
  mid: new Vector3(1.95, 0, -0.1),
  hind: new Vector3(1.6, 0, -2.15),
};
const FORWARD = new Vector3(0, 0, 1);

/**
 * Poses an ant's parts on uneven ground: a tripod gait whose feet are dropped onto the ground
 * under them, with the legs solved from the hip to the foot.
 */
export class AntPoser {
  readonly #body = new Matrix4();
  readonly #matrix = new Matrix4();
  readonly #local = new Matrix4();
  readonly #turn = new Quaternion();
  readonly #right = new Vector3();
  readonly #up = new Vector3();
  readonly #ahead = new Vector3();
  readonly #hip = new Vector3();
  readonly #root = new Vector3();
  readonly #foot = new Vector3();
  readonly #ankle = new Vector3();
  readonly #knee = new Vector3();
  readonly #inward = new Vector3();
  readonly #bend = new Vector3();
  readonly #x = new Vector3();
  readonly #y = new Vector3();
  readonly #z = new Vector3();
  readonly #size = new Vector3();
  readonly #scale = new Vector3();
  readonly #offset = new Vector3();

  pose(ant: AntStance, sink: PartSink): void {
    const { place, scale } = ant;
    this.#up.copy(place.normal);
    this.#ahead.copy(place.forward);
    this.#right.crossVectors(this.#up, this.#ahead).normalize();
    const cycle = (ant.walked / (STRIDE * scale)) * Math.PI * 2;
    const bob = ant.walking ? 0.025 * Math.sin(cycle * 2) : 0.012 * Math.sin(ant.time * 1.7);
    this.#body.makeBasis(this.#right, this.#up, this.#ahead);
    this.#body.scale(this.#size.setScalar(scale));
    this.#body.setPosition(
      this.#offset.copy(place.position).addScaledVector(this.#up, (BODY_HEIGHT + bob) * scale),
    );
    this.#trunk(ant, cycle, sink);
    for (const side of [1, -1] as const) {
      this.#antenna(ant, side, sink);
      LEG_PAIRS.forEach((pair, i) => {
        // Front and hind legs of one side swing with the middle leg of the other.
        const tripod = (i + (side === 1 ? 0 : 1)) % 2;
        this.#leg(ant, pair, side, tripod / 2, sink);
      });
    }
  }

  #trunk(ant: AntStance, cycle: number, sink: PartSink): void {
    const wide = ant.queen ? 1.35 : 1;
    const breath = Math.sin(ant.time * 1.1 + ant.phase * 9);
    const sway = ant.walking ? 0.03 * Math.sin(cycle) : 0.02 * breath;
    this.#part('mesosoma', [0, 0, 0], [0, 0, 0], wide, sink);
    this.#part(
      'gaster',
      [0, -0.1, -0.72 * wide],
      [-0.1 + 0.03 * breath, sway, 0],
      ant.queen ? 1.9 : 1,
      sink,
    );
    const look = 0.12 * Math.sin(ant.time * 0.9 + ant.phase * 20);
    this.#part('head', [0, 0.1, 0.76 * wide], [0.34, look, 0], ant.queen ? 1.12 : 1, sink);
  }

  /** The jaws and the antenna of one side; the head's matrix is still in `#matrix`. */
  #antenna(ant: AntStance, side: 1 | -1, sink: PartSink): void {
    const t = ant.time + ant.phase * 13 + (side === 1 ? 0 : 1.9);
    const look = 0.12 * Math.sin(ant.time * 0.9 + ant.phase * 20);
    const head = this.#place(
      [0, 0.1, ant.queen ? 1.03 : 0.76],
      [0.34, look, 0],
      ant.queen ? 1.12 : 1,
    );
    this.#child(head, [side * 0.13, -0.18, 0.8], [0.05, side * -0.08, 0], side, 'mandible', sink);
    const lift = -0.5 + 0.14 * Math.sin(t * 2.3);
    const spread = side * (0.72 + 0.16 * Math.sin(t * 1.7));
    const scape = this.#child(head, [side * 0.15, 0.15, 0.6], [lift, spread, 0], 1, 'scape', sink);
    const tap = 1.02 + 0.3 * Math.sin(t * 4.1) * Math.sin(t * 0.7);
    this.#child(scape, [0, 0, 0.9], [tap, side * -0.5, 0], 1, 'funiculus', sink);
  }

  readonly #headMatrix = new Matrix4();
  readonly #childMatrix = new Matrix4();
  readonly #euler = new Matrix4();

  #place(at: Triple, turn: Triple, size: number): Matrix4 {
    this.#compose(at, turn, this.#scale.setScalar(size));
    return this.#headMatrix.multiplyMatrices(this.#body, this.#local);
  }

  #part(part: AntPart, at: Triple, turn: Triple, size: number, sink: PartSink): void {
    sink(part, this.#place(at, turn, size));
  }

  #child(
    parent: Matrix4,
    at: Triple,
    turn: Triple,
    mirror: 1 | -1,
    part: AntPart,
    sink: PartSink,
  ): Matrix4 {
    // The jaw's other side is a half turn about its own axis, not a mirror image: a negative
    // scale would turn its faces inside out.
    this.#compose(at, turn, this.#scale.setScalar(1), mirror === -1 ? Math.PI : 0);
    this.#childMatrix.multiplyMatrices(parent, this.#local);
    sink(part, this.#childMatrix);
    return this.#childMatrix;
  }

  #compose(at: Triple, turn: Triple, scale: Vector3, roll = 0): void {
    this.#local.makeRotationY(turn[1]);
    this.#local.multiply(this.#euler.makeRotationX(turn[0]));
    this.#local.multiply(this.#euler.makeRotationZ(turn[2] + roll));
    this.#local.scale(scale);
    this.#local.setPosition(at[0], at[1], at[2]);
  }

  #leg(ant: AntStance, pair: LegPair, side: 1 | -1, offset: number, sink: PartSink): void {
    const { scale } = ant;
    const size = LEG_LENGTHS[pair];
    this.#footOf(ant, pair, side, offset);
    const hip = HIPS[pair];
    this.#root.set(hip.x * side, hip.y, hip.z).applyMatrix4(this.#body);
    // The coxa leans down and out towards the foot.
    this.#inward.subVectors(this.#foot, this.#root).normalize();
    this.#inward.addScaledVector(this.#up, -0.55).normalize();
    this.#hip.copy(this.#root).addScaledVector(this.#inward, size.coxa * scale * 0.9);
    this.#segment(`${pair}_coxa`, this.#root, this.#hip, scale, sink);
    // The tarsus lies low, from the ankle out to the foot.
    this.#inward.subVectors(this.#root, this.#foot);
    this.#inward.addScaledVector(this.#up, -this.#inward.dot(this.#up)).normalize();
    this.#ankle
      .copy(this.#foot)
      .addScaledVector(this.#inward, size.tarsus * scale * 0.9)
      .addScaledVector(this.#up, size.tarsus * scale * 0.42);
    this.#solveKnee(size.femur * scale, size.tibia * scale);
    this.#segment(`${pair}_femur`, this.#hip, this.#knee, scale, sink);
    this.#segment(`${pair}_tibia`, this.#knee, this.#ankle, scale, sink);
    this.#segment(`${pair}_tarsus`, this.#ankle, this.#foot, scale, sink);
  }

  #footOf(ant: AntStance, pair: LegPair, side: 1 | -1, offset: number): void {
    const { place, scale } = ant;
    const rest = FEET[pair];
    let along = 0;
    let lift = 0;
    if (ant.walking) {
      const cycle = ant.walked / (STRIDE * scale) + offset + ant.phase;
      const t = cycle - Math.floor(cycle);
      const sweep = STRIDE * DUTY;
      if (t < DUTY) along = sweep * (0.5 - t / DUTY);
      else {
        const s = (t - DUTY) / (1 - DUTY);
        along = sweep * (s * s * (3 - 2 * s) - 0.5);
        lift = LIFT * Math.sin(Math.PI * s);
      }
    }
    this.#foot
      .copy(place.position)
      .addScaledVector(this.#right, rest.x * side * scale)
      .addScaledVector(this.#ahead, (rest.z + along) * scale);
    const flat = this.#offset.copy(this.#foot);
    dropOnto(place.side, this.#foot);
    // At an edge the ground under a foot may be far off: the foot then stays at body level.
    const reach = this.#offset.subVectors(this.#foot, flat);
    const height = Math.max(-0.7, Math.min(0.6, reach.dot(this.#up) / scale)) * scale;
    this.#foot.sub(reach).addScaledVector(this.#up, height + (lift + 0.03) * scale);
  }

  /** Two-bone solve: the knee stands up and outwards. */
  #solveKnee(femur: number, tibia: number): void {
    this.#z.subVectors(this.#ankle, this.#hip);
    const span = Math.min(this.#z.length(), (femur + tibia) * 0.999);
    this.#z.normalize();
    this.#ankle.copy(this.#hip).addScaledVector(this.#z, span);
    const along = (femur * femur + span * span - tibia * tibia) / (2 * span);
    const height = Math.sqrt(Math.max(0, femur * femur - along * along));
    this.#bend.copy(this.#up).addScaledVector(this.#inward, -0.25);
    this.#bend.addScaledVector(this.#z, -this.#bend.dot(this.#z)).normalize();
    this.#knee.copy(this.#hip).addScaledVector(this.#z, along).addScaledVector(this.#bend, height);
  }

  /** Lays a limb part from one joint to the next, its top turned up. */
  #segment(part: AntPart, from: Vector3, to: Vector3, scale: number, sink: PartSink): void {
    this.#z.subVectors(to, from);
    if (this.#z.lengthSq() < 1e-12) this.#z.copy(FORWARD);
    this.#z.normalize();
    this.#x.crossVectors(this.#up, this.#z);
    if (this.#x.lengthSq() < 1e-6) this.#x.copy(this.#right);
    this.#x.normalize();
    this.#y.crossVectors(this.#z, this.#x);
    this.#matrix.makeBasis(this.#x, this.#y, this.#z);
    this.#turn.setFromRotationMatrix(this.#matrix);
    this.#matrix.compose(from, this.#turn, this.#size.setScalar(scale));
    sink(part, this.#matrix);
  }
}

type Triple = readonly [number, number, number];
