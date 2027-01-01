import type { Colony } from '../colony/Colony';
import { drawRng } from '../core/drawRng';
import { type BioMs, MS_PER_HOUR } from '../core/units';
import { keepsBrood, serves, type Zone } from '../world/Zone';
import type { ClimateNow, Rule, RuleContext } from './Rule';

/** How the queen walks about (content/balance/queen.ts). */
export interface RoamingBalance {
  readonly roam: { readonly stayBioHours: number; readonly broodWeight: number };
  readonly dryMargin: number;
}

/** The draw's own stream. */
const ROAM_SALT = 0x51ee7;

/**
 * The queen walks from chamber to chamber (M8-21, ADR-0165), brood chambers more often, and
 * never stays in a waterlogged one while there is a drier. While the young are rescued she goes
 * with them; in winter she keeps to the colony's winter chamber. With a chamber of her own (M8-24,
 * ADR-0183) she stays in that, unless it is waterlogged. She goes among the waste last.
 *
 * Which chamber is hers depends only on the seed, the slot of the biological time and which
 * chambers are dry, so nothing more is saved, and it is the same live and away: every slot draws
 * an order of the chambers, and she is in the first dry one.
 */
export class QueenRoaming implements Rule {
  readonly id = 'roaming';
  readonly #balance: RoamingBalance;
  readonly #zones: readonly Zone[];
  readonly #soakedFrom: number;
  readonly #seed: number;
  readonly #stayMs: number;
  /** The slot the order was drawn for, and each chamber's place in it (the least is first). */
  #slot = -1;
  readonly #rank: number[] = [];

  /** `zones`: the nest's zones by id, the same array as chambers are dug. */
  constructor(b: RoamingBalance, zones: readonly Zone[], soakedFrom: number, seed: number) {
    if (!(b.roam.stayBioHours > 0 && b.roam.broodWeight > 0)) {
      throw new RangeError('Bad roaming balance');
    }
    this.#balance = b;
    this.#zones = zones;
    this.#soakedFrom = soakedFrom;
    this.#seed = seed;
    this.#stayMs = b.roam.stayBioHours * MS_PER_HOUR;
  }

  apply({ colony, climate, bioMs, rescueTo = -1 }: RuleContext): void {
    const { queen } = colony;
    if (!queen || this.#zones.length === 0) return;
    const called = calledTo(colony, rescueTo);
    if (this.#zones[called] && this.#dry(climate, called, queen.chamber)) {
      queen.moveTo(called);
      return;
    }
    this.#draw(bioMs);
    queen.moveTo(this.#first(climate, queen.chamber));
  }

  /** The first dry chamber of the slot's order; with none, the driest there is. */
  #first(climate: ClimateNow | null, now: number): number {
    let first = -1;
    let driest = 0;
    for (let z = 0; z < this.#zones.length; z++) {
      if (moistureOf(climate, z) < moistureOf(climate, driest)) driest = z;
      if (!this.#dry(climate, z, now)) continue;
      if (first < 0 || this.#before(z, first)) first = z;
    }
    return first < 0 ? driest : first;
  }

  /** Whether she would rather be in chamber `a` than in `b`: her own, then the slot's order. */
  #before(a: number, b: number): boolean {
    const liking = likes(this.#zones[a]);
    const other = likes(this.#zones[b]);
    if (liking !== other) return liking > other;
    return (this.#rank[a] ?? 0) < (this.#rank[b] ?? 0);
  }

  /** Dry enough to stay in; to enter, by a margin, so she does not go to and fro at the edge. */
  #dry(climate: ClimateNow | null, zone: number, now: number): boolean {
    const margin = zone === now ? 0 : this.#balance.dryMargin;
    return moistureOf(climate, zone) < this.#soakedFrom - margin;
  }

  /** Draws the slot's order, once: by exponential waits, the likelier a chamber the shorter. */
  #draw(bioMs: BioMs): void {
    const slot = Math.max(0, Math.floor(bioMs / this.#stayMs));
    if (slot === this.#slot && this.#rank.length === this.#zones.length) return;
    this.#slot = slot;
    const rng = drawRng(ROAM_SALT, this.#seed, slot);
    for (let z = 0; z < this.#zones.length; z++) {
      const zone = this.#zones[z];
      const weight = zone && keepsBrood(zone) ? this.#balance.roam.broodWeight : 1;
      this.#rank[z] = -Math.log(1 - rng.float()) / weight;
    }
  }
}

/** Her own chamber before any other, the waste's after them all. */
function likes(zone: Zone | undefined): number {
  if (!zone || zone.purpose === 'waste') return 0;
  return serves(zone, 'queen') ? 2 : 1;
}

/** Where she is called: the rescue's chamber, else the winter's; −1 without either. */
function calledTo({ winterHome, winterZone }: Colony, rescueTo: number): number {
  if (rescueTo >= 0) return rescueTo;
  return winterHome >= 0 ? winterHome : winterZone;
}

function moistureOf(climate: ClimateNow | null, zone: number): number {
  return climate?.zoneMoisture[zone] ?? 0;
}
