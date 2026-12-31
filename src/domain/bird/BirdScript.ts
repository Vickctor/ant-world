import type { Rng } from '../core/Rng';
import type { GroundObstacle } from '../world/SurfaceNav';
import type { BirdAct, BirdBalance, BirdDeed, BirdHabits } from './BirdVisit';

/** The clearing as the bird sees it. */
export interface BirdGround {
  readonly entrance: { readonly x: number; readonly z: number };
  readonly obstacles: readonly GroundObstacle[];
}

/** Places tried before it gives a landing or a hop up. */
const LANDING_TRIES = 200;
const HOP_TRIES = 16;
/** A hop turns the bird by at most about this much from where it faces (radians). */
const HOP_TURN_RAD = 1.1;
/** After so many tries it turns wherever there is room. */
const TURN_FREELY_AFTER = 8;

/**
 * Writes what a bird does in one visit (MV-01): it lands, looks round, sings, hops from place to
 * place over free ground, pecks and preens, and flies off. All of it is drawn at once from the
 * visit's own stream, so the picture and the model's rules (MV-02) follow the same pecks.
 */
export class BirdScript {
  readonly #rng: Rng;
  readonly #ground: BirdGround;
  readonly #balance: BirdBalance;
  readonly #habits: BirdHabits;
  readonly #acts: BirdAct[] = [];
  #ms = 0;
  #x = 0;
  #z = 0;
  #yaw = 0;

  constructor(rng: Rng, ground: BirdGround, balance: BirdBalance, habits: BirdHabits) {
    this.#rng = rng;
    this.#ground = ground;
    this.#balance = balance;
    this.#habits = habits;
  }

  /** The visit's acts, or null where there is no room to land. */
  write(): readonly BirdAct[] | null {
    if (!this.#land()) return null;
    const { ms } = this.#balance;
    const { places, pecksAtPlace, preenChance, sings } = this.#habits;
    this.#stay('arrive', ms.arrive);
    this.#stay('look', ms.settle);
    if (sings) this.#stay('sing', ms.sing);
    const count = this.#whole(places);
    const preensAt = preenChance > 0 ? this.#rng.int(count) : -1;
    for (let place = 0; place < count; place++) {
      this.#hopOn();
      this.#stay('look', this.#between(ms.look));
      for (let k = this.#whole(pecksAtPlace); k > 0; k--) this.#peck();
      if (place === preensAt || this.#rng.chance(preenChance)) {
        this.#stay('preen', this.#between(ms.preen));
      }
    }
    this.#stay('look', this.#between(ms.look));
    this.#stay('leave', ms.leave);
    return this.#acts;
  }

  #land(): boolean {
    const { entrance } = this.#ground;
    const [near, far] = this.#habits.landsMm;
    for (let k = 0; k < LANDING_TRIES; k++) {
      const angle = this.#rng.float() * Math.PI * 2;
      const away = near + (far - near) * this.#rng.float();
      const x = entrance.x + Math.sin(angle) * away;
      const z = entrance.z + Math.cos(angle) * away;
      if (!this.#free(x, z)) continue;
      this.#x = x;
      this.#z = z;
      this.#yaw = this.#rng.float() * Math.PI * 2;
      return true;
    }
    return false;
  }

  #hopOn(): void {
    const { ms } = this.#balance;
    for (let k = this.#whole(this.#habits.hopsBetween); k > 0; k--) {
      this.#hop();
      this.#stay('look', this.#between(ms.pause));
    }
  }

  /** One hop to a free spot, mostly forwards; it stays where it is if there is none. */
  #hop(): void {
    const { hopMm, ms } = this.#balance;
    for (let k = 0; k < HOP_TRIES; k++) {
      const most = k < TURN_FREELY_AFTER ? HOP_TURN_RAD : Math.PI;
      const yaw = this.#yaw + (this.#rng.float() * 2 - 1) * most;
      const far = this.#between(hopMm);
      const toX = this.#x + Math.sin(yaw) * far;
      const toZ = this.#z + Math.cos(yaw) * far;
      if (!this.#free(toX, toZ)) continue;
      this.#add('hop', ms.hop, toX, toZ, yaw);
      this.#x = toX;
      this.#z = toZ;
      this.#yaw = yaw;
      return;
    }
  }

  #peck(): void {
    const { peck, ms } = this.#balance;
    const yaw = this.#yaw + (this.#rng.float() * 2 - 1) * peck.sideRad;
    const reach = this.#between(peck.reachMm);
    const toX = this.#x + Math.sin(yaw) * reach;
    const toZ = this.#z + Math.cos(yaw) * reach;
    this.#add('peck', ms.peck, toX, toZ, this.#yaw);
  }

  #stay(deed: BirdDeed, ms: number): void {
    this.#add(deed, ms, this.#x, this.#z, this.#yaw);
  }

  #add(deed: BirdDeed, ms: number, toX: number, toZ: number, toYaw: number): void {
    const from = { x: this.#x, z: this.#z, yaw: this.#yaw };
    const startMs = this.#ms;
    this.#ms += Math.round(ms);
    this.#acts.push({ deed, startMs, endMs: this.#ms, ...from, toX, toZ, toYaw });
  }

  /** Whether its feet can stand at (x, z). */
  #free(x: number, z: number): boolean {
    const { entranceMm, clearingMm, clearanceMm } = this.#balance.ground;
    const { entrance, obstacles } = this.#ground;
    if (Math.hypot(x, z) > clearingMm) return false;
    const away = Math.hypot(x - entrance.x, z - entrance.z);
    if (away < entranceMm || away > this.#habits.strayMm) return false;
    return obstacles.every((o) => Math.hypot(x - o.x, z - o.z) >= o.radius + clearanceMm);
  }

  #between([from, to]: readonly [number, number]): number {
    return from + (to - from) * this.#rng.float();
  }

  #whole([from, to]: readonly [number, number]): number {
    return from + this.#rng.int(to - from + 1);
  }
}
