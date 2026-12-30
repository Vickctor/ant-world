import { drawRng } from '../core/drawRng';
import { hashString } from '../core/hash';
import { type BirdGround, BirdScript } from './BirdScript';
import type { BirdBalance, BirdVisit } from './BirdVisit';

const SALT = hashString('bird-visit');
const CALLED_SALT = hashString('called-bird');

/** How high the sun stands at a garden time (degrees). */
export type SunAt = (worldMs: number) => number;

/**
 * When a bird comes to the clearing (MV-01, ADR-0170): every slot of the garden's time may bring
 * one, drawn from the seed and the slot alone, with all it will do. So there is nothing to save,
 * and the same birds come whether the player is there or not. One is here at a time.
 */
export class BirdVisits {
  readonly #seed: number;
  readonly #ground: BirdGround;
  readonly #sunAt: SunAt;
  readonly #balance: BirdBalance;
  /** The slot last drawn, for it is asked for again and again. */
  #slot = Number.NaN;
  #drawn: BirdVisit | null = null;
  /** The debug panel's bird; it goes with the page, no save keeps it. */
  #called: BirdVisit | null = null;
  #calls = 0;

  constructor(seed: number, ground: BirdGround, sunAt: SunAt, balance: BirdBalance) {
    this.#seed = seed >>> 0;
    this.#ground = ground;
    this.#sunAt = sunAt;
    this.#balance = balance;
  }

  /** The visit going on at garden time `worldMs`, or null. */
  at(worldMs: number): BirdVisit | null {
    if (isOn(this.#called, worldMs)) return this.#called;
    const slot = Math.floor(worldMs / this.#balance.slotMs);
    if (slot !== this.#slot) {
      this.#slot = slot;
      this.#drawn = this.draw(slot);
    }
    return isOn(this.#drawn, worldMs) ? this.#drawn : null;
  }

  /** The bird of `slot`, or null: it comes and goes within the slot. */
  draw(slot: number): BirdVisit | null {
    const { slotMs, chance, minSunDeg } = this.#balance;
    const rng = drawRng(SALT, this.#seed, slot);
    if (!rng.chance(chance)) return null;
    const when = rng.float();
    const acts = new BirdScript(rng, this.#ground, this.#balance).write();
    const lengthMs = acts?.at(-1)?.endMs ?? 0;
    if (!acts || lengthMs > slotMs) return null;
    const arrivesAt = Math.floor(slot * slotMs + when * (slotMs - lengthMs));
    if (this.#sunAt(arrivesAt) < minSunDeg) return null;
    return { id: slot, arrivesAt, lengthMs, seed: rng.nextUint32(), acts };
  }

  /** Debug: a bird comes at `worldMs`, whatever the hour; false while one is here. */
  call(worldMs: number): boolean {
    if (this.at(worldMs)) return false;
    this.#calls++;
    const rng = drawRng(CALLED_SALT, this.#seed, this.#calls);
    const acts = new BirdScript(rng, this.#ground, this.#balance).write();
    if (!acts) return false;
    const lengthMs = acts.at(-1)?.endMs ?? 0;
    const seed = rng.nextUint32();
    this.#called = { id: -this.#calls, arrivesAt: worldMs, lengthMs, seed, acts };
    return true;
  }
}

function isOn(visit: BirdVisit | null, worldMs: number): boolean {
  return visit !== null && worldMs >= visit.arrivesAt && worldMs < visit.arrivesAt + visit.lengthMs;
}
