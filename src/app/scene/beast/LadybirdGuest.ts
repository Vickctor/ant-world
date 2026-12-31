import type { LadybirdInfo } from '@application/beastInfo';
import { APHID_SEAT_FLOATS, type AphidsInfo } from '@application/SimulationPort';
import {
  type BufferGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from '@view3d/gfx/three';
import { ladybirdShape } from '../forest/life/critterShapes';
import { flyingLadybirdShape } from './flyingLadybird';

/** How long it flies in, and off (s); from how far and how high (mm). */
const FLIES_S = 2.6;
const FROM = { outMm: 260, upMm: 190 } as const;
/** It stays at an aphid so long, then walks on to the next one (s). */
const EATS_S = 14;
const WALKS_S = 2.5;
/** It stands over the aphids (mm), and its clear wings beat so fast (rad/s). */
const OVER_MM = 1.3;
const BEATS = 95;

interface Flight {
  readonly at: number;
  readonly away: boolean;
  /** Which way it comes from, or goes. */
  readonly turn: number;
}

/**
 * The ladybird among the aphids (MV-04): it flies in with its wing cases up, goes from aphid to
 * aphid on the stalk, and flies up when it has had enough or the ants come at it.
 */
export class LadybirdGuest {
  readonly object = new Group();
  readonly #material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.35 });
  readonly #sits: Mesh;
  readonly #flies: Mesh;
  #id = 0;
  #seats: Float32Array | null = null;
  #most = 0;
  #flight: Flight | null = null;
  #satAt = 0;
  #s = 0;
  readonly #place = new Vector3();
  readonly #next = new Vector3();
  readonly #turn = new Quaternion();
  readonly #turnNext = new Quaternion();

  constructor() {
    this.#sits = new Mesh(coloured(ladybirdShape()), this.#material);
    this.#flies = new Mesh(coloured(flyingLadybirdShape()), this.#material);
    this.#sits.castShadow = true;
    this.#flies.castShadow = true;
    this.object.name = 'LadybirdGuest';
    this.object.add(this.#sits, this.#flies);
    this.object.visible = false;
  }

  /** Where it is now, or null with none in sight. */
  get shown(): Vector3 | null {
    return this.object.visible ? this.object.position : null;
  }

  /** It is in the air. */
  get flies(): boolean {
    return this.#flight !== null;
  }

  /** A few times a second: who is on which plant. */
  sync(info: LadybirdInfo | null, aphids: AphidsInfo | null): void {
    if (info && info.id !== this.#id) {
      this.#id = info.id;
      this.#flight = { at: this.#s, away: false, turn: info.id * 2.4 };
      this.#satAt = this.#s + FLIES_S;
    } else if (!info && this.#seats && !this.#flight?.away) {
      this.#flight = { at: this.#s, away: true, turn: this.#id * 1.7 + 1 };
    }
    const colony = info && aphids?.colonies.find(({ plant }) => plant === info.plant);
    if (!colony) return;
    this.#seats = colony.seats;
    this.#most = Math.min(colony.count, colony.seats.length / APHID_SEAT_FLOATS);
  }

  /** Every frame, at `s` seconds of the view's clock. */
  update(s: number): void {
    this.#s = s;
    const seats = this.#seats;
    const count = Math.floor(this.#most);
    if (!seats || count < 1) {
      this.object.visible = false;
      return;
    }
    const since = Math.max(0, s - this.#satAt);
    const step = Math.floor(since / EATS_S);
    this.#sitAt(seats, this.#seatOf(step, count), this.#place, this.#turn);
    const walks = (since % EATS_S) / WALKS_S - (EATS_S / WALKS_S - 1);
    if (walks > 0) {
      this.#sitAt(seats, this.#seatOf(step + 1, count), this.#next, this.#turnNext);
      this.#place.lerp(this.#next, walks);
      this.#turn.slerp(this.#turnNext, walks);
    }
    this.object.visible = true;
    this.#fly(s);
  }

  dispose(): void {
    this.#sits.geometry.dispose();
    this.#flies.geometry.dispose();
    this.#material.dispose();
  }

  /** On its way in or off it is that far from its place; it sits otherwise. */
  #fly(s: number): void {
    const flight = this.#flight;
    const share = flight ? (s - flight.at) / FLIES_S : 1;
    const flying = flight !== null && share < 1;
    this.#flies.visible = flying;
    this.#sits.visible = !flying;
    this.object.position.copy(this.#place);
    this.object.quaternion.copy(this.#turn);
    if (!flight || !flying) {
      if (flight?.away) {
        this.#seats = null;
        this.object.visible = false;
      }
      this.#flight = null;
      return;
    }
    // Off it goes at a bound; in it comes slower and slower.
    const far = flight.away ? share ** 1.5 : (1 - share) ** 1.7;
    const [sin, cos] = [Math.sin(flight.turn), Math.cos(flight.turn)];
    this.object.position.x += cos * FROM.outMm * far;
    this.object.position.z += sin * FROM.outMm * far;
    this.object.position.y += FROM.upMm * far + 6 * Math.sin(s * 9) * far;
    const yaw = Math.atan2(-sin, cos) + (flight.away ? 0 : Math.PI);
    this.object.quaternion.setFromAxisAngle(UP, yaw);
    this.#flies.scale.z = 0.35 + 0.65 * Math.abs(Math.sin(s * BEATS));
  }

  #seatOf(step: number, count: number): number {
    return (this.#id * 7 + step * 5) % count;
  }

  /** On the aphid of seat `k`: its back away from the stalk, its head the way the aphid's is. */
  #sitAt(seats: Float32Array, k: number, place: Vector3, turn: Quaternion): void {
    const at = k * APHID_SEAT_FLOATS;
    const own = (o: number) => seats[at + o] ?? 0;
    turn.set(own(3), own(4), own(5), own(6)).multiply(FACING);
    place.set(0, OVER_MM, 0).applyQuaternion(turn);
    place.set(place.x + own(0), place.y + own(1), place.z + own(2));
  }
}

const UP = new Vector3(0, 1, 0);
/** The ladybird faces +x, the aphids +z. */
const FACING = new Quaternion().setFromRotationMatrix(new Matrix4().makeRotationY(-Math.PI / 2));

/** `CritterMesh` keeps the colours as `shade`; a plain material reads them as `color`. */
function coloured(shape: BufferGeometry): BufferGeometry {
  return shape.setAttribute('color', shape.getAttribute('shade'));
}
