import { drawRng } from '../core/drawRng';
import { hashString } from '../core/hash';
import type { SeededRng } from '../core/SeededRng';
import { type BirdGround, BirdScript } from './BirdScript';
import type { BirdBalance, BirdVisit } from './BirdVisit';

const SALT = hashString('bird-visit');
const CALLED_SALT = hashString('called-bird');
const HUNGRY_SALT = hashString('hungry-bird');
const SEEDS_SALT = hashString('bird-seeds');
/** The slots kept drawn: those a feather may still lie from, and a few more. */
const KEPT = 16;

/** How high the sun stands at a garden time (degrees). */
export type SunAt = (worldMs: number) => number;

/** Where a bird's feather lies. */
export interface Feather {
  readonly id: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
}

/**
 * When a bird comes to the clearing (MV-01, ADR-0170): every slot of the garden's time may bring
 * one, drawn from the seed and the slot alone, with all it will do. So there is nothing to save,
 * and the same birds come whether the player is there or not. One is here at a time. Now and then
 * it is a hungry one (MV-02, ADR-0171); with `gentle`, where nobody dies, never.
 */
export class BirdVisits {
  readonly #seed: number;
  readonly #ground: BirdGround;
  readonly #sunAt: SunAt;
  readonly #balance: BirdBalance;
  readonly #gentle: boolean;
  /** The slots drawn lately, for they are asked for again and again. */
  readonly #drawn = new Map<number, BirdVisit | null>();
  /** The debug panel's bird; it goes with the page, no save keeps it. */
  #called: BirdVisit | null = null;
  #calls = 0;

  constructor(
    seed: number,
    ground: BirdGround,
    sunAt: SunAt,
    balance: BirdBalance,
    gentle = false,
  ) {
    this.#seed = seed >>> 0;
    this.#ground = ground;
    this.#sunAt = sunAt;
    this.#balance = balance;
    this.#gentle = gentle;
  }

  /** The bird on the clearing at garden time `worldMs`, or null. */
  at(worldMs: number): BirdVisit | null {
    if (isOn(this.#called, worldMs)) return this.#called;
    const visit = this.#ofSlot(this.#slotOf(worldMs));
    return isOn(visit, worldMs) ? visit : null;
  }

  /** The bird there at `worldMs`, or the hungry one flying over before it lands; null for none. */
  near(worldMs: number): BirdVisit | null {
    const there = this.at(worldMs);
    if (there) return there;
    if (this.#flyingOver(this.#called, worldMs)) return this.#called;
    const { omenMs } = this.#balance.hungry;
    const next = this.at(worldMs + omenMs) ?? this.#ofSlot(this.#slotOf(worldMs + omenMs));
    return this.#flyingOver(next, worldMs) ? next : null;
  }

  /**
   * Calls `each` for every visit any of which, its flying over too, falls between the times; with
   * `leaving`, only for those that take or leave something, which spares drawing the others.
   */
  during(from: number, to: number, each: (visit: BirdVisit) => void, leaving = false): void {
    const { omenMs } = this.#balance.hungry;
    const last = this.#slotOf(to + omenMs);
    for (let slot = this.#slotOf(from); slot <= last; slot++) {
      if (leaving && !this.#isHungry(slot) && !this.#bringsSeeds(slot)) continue;
      const visit = this.#ofSlot(slot);
      if (visit && this.#overlaps(visit, from, to)) each(visit);
    }
    if (this.#called && this.#overlaps(this.#called, from, to)) each(this.#called);
  }

  /** The feather lying on the clearing at `worldMs`: the last one left, if not too long ago. */
  featherAt(worldMs: number): Feather | null {
    const { lastsMs } = this.#balance.feather;
    let last = left(this.#called, worldMs, lastsMs);
    const now = this.#slotOf(worldMs);
    for (let slot = now; slot >= this.#slotOf(worldMs - lastsMs) && !last; slot--) {
      last = left(this.#ofSlot(slot), worldMs, lastsMs);
    }
    const from = last?.acts.at(-1);
    if (!last || !from) return null;
    // Beside its feet, never where it stood: it would lie in its shadow.
    const aside = from.yaw + Math.PI / 2;
    const [x, z] = [from.x + Math.sin(aside) * 22, from.z + Math.cos(aside) * 22];
    return { id: last.id, x, z, yaw: ((last.seed % 1_000) / 1_000) * Math.PI * 2 };
  }

  /** The bird of `slot`, or null: it comes and goes within the slot. */
  draw(slot: number): BirdVisit | null {
    const { slotMs, chance, minSunDeg } = this.#balance;
    const rng = drawRng(SALT, this.#seed, slot);
    const hungry = this.#isHungry(slot);
    if (!rng.chance(chance) && !hungry) return null;
    const when = rng.float();
    const visit = this.#write(rng, slot, hungry, (lengthMs) =>
      Math.floor(slot * slotMs + when * (slotMs - lengthMs)),
    );
    if (!visit || visit.lengthMs > slotMs) return null;
    return this.#sunAt(visit.arrivesAt) < minSunDeg ? null : visit;
  }

  /** Debug: a bird comes at `worldMs`, whatever the hour; false while one is here. */
  call(worldMs: number, hungry = false): boolean {
    if (this.near(worldMs)) return false;
    this.#calls++;
    const rng = drawRng(CALLED_SALT, this.#seed, this.#calls);
    const hunts = hungry && !this.#gentle;
    // Its warning belongs to the next step: this one's moment is past already.
    const arrivesAt = worldMs + (hunts ? this.#balance.hungry.omenMs + 1 : 0);
    this.#called = this.#write(rng, -this.#calls, hunts, () => arrivesAt);
    return this.#called !== null;
  }

  #write(
    rng: SeededRng,
    id: number,
    hungry: boolean,
    arrivesAt: (lengthMs: number) => number,
  ): BirdVisit | null {
    const { calm, hungry: hunter, feather } = this.#balance;
    const habits = hungry ? hunter.habits : calm;
    const acts = new BirdScript(rng, this.#ground, this.#balance, habits).write();
    if (!acts) return null;
    const lengthMs = acts.at(-1)?.endMs ?? 0;
    const seed = rng.nextUint32();
    return {
      ...{ id, arrivesAt: arrivesAt(lengthMs), lengthMs, seed, acts, hungry },
      drops: hungry ? 'insect' : this.#bringsSeeds(id) ? 'seeds' : null,
      feather: rng.chance(feather.chance) || hungry,
    };
  }

  /** Whether the calm bird of `slot` lets seeds fall. */
  #bringsSeeds(slot: number): boolean {
    return drawRng(SEEDS_SALT, this.#seed, slot >>> 0).chance(this.#balance.drops.seedsChance);
  }

  /** Whether `slot` is the one the hungry bird of its hours takes. */
  #isHungry(slot: number): boolean {
    if (this.#gentle) return false;
    const { slotMs, hungry } = this.#balance;
    const slots = Math.round(hungry.everyMs / slotMs);
    const hours = Math.floor(slot / slots);
    const rng = drawRng(HUNGRY_SALT, this.#seed, hours);
    return rng.chance(hungry.chance) && rng.int(slots) === slot - hours * slots;
  }

  #slotOf(worldMs: number): number {
    return Math.floor(worldMs / this.#balance.slotMs);
  }

  #ofSlot(slot: number): BirdVisit | null {
    const known = this.#drawn.get(slot);
    if (known !== undefined) return known;
    if (this.#drawn.size >= KEPT) {
      for (const oldest of this.#drawn.keys()) {
        this.#drawn.delete(oldest);
        break;
      }
    }
    const visit = this.draw(slot);
    this.#drawn.set(slot, visit);
    return visit;
  }

  #flyingOver(visit: BirdVisit | null, worldMs: number): boolean {
    if (!visit?.hungry || worldMs >= visit.arrivesAt) return false;
    return worldMs >= visit.arrivesAt - this.#balance.hungry.omenMs;
  }

  #overlaps({ arrivesAt, lengthMs, hungry }: BirdVisit, from: number, to: number): boolean {
    const begins = arrivesAt - (hungry ? this.#balance.hungry.omenMs : 0);
    return begins <= to && arrivesAt + lengthMs > from;
  }
}

function isOn(visit: BirdVisit | null, worldMs: number): boolean {
  return visit !== null && worldMs >= visit.arrivesAt && worldMs < visit.arrivesAt + visit.lengthMs;
}

/** `visit` if it left a feather, and went at most `lastsMs` before `worldMs`. */
function left(visit: BirdVisit | null, worldMs: number, lastsMs: number): BirdVisit | null {
  if (!visit?.feather) return null;
  const gone = worldMs - visit.arrivesAt - visit.lengthMs;
  return gone >= 0 && gone < lastsMs ? visit : null;
}
