import type { Rng } from '../core/Rng';
import type { Season } from '../time/Season';
import { type ForestLayout, saplingTrunkMm } from './ForestLayout';
import { FRUIT_OF, type FruitKind } from './forestSpecies';

/** How the forest's plants drop their fruit (content/balance/food.ts, M5-02f, ADR-0093). */
export interface FruitBalance {
  /** Every slot one fruit falls with this chance when every plant bears in full. */
  readonly chancePerSlot: number;
  /** How much one plant of each sort drops, against the others: an old oak more than a bush. */
  readonly bearerWeight: {
    readonly trunk: number;
    readonly sapling: number;
    readonly bush: number;
    readonly clump: number;
    /** A plant in the clearing's sun bears this many times more (M5-02f). */
    readonly sunny: number;
  };
  /** Each fruit's share in each season: 1 at its fullest, 0 when it has none. */
  readonly seasons: Readonly<Record<FruitKind, Readonly<Record<Season, number>>>>;
}

/** A plant that drops fruit: a ring round it where the fruit lands (mm), and how much it drops. */
export interface FruitBearer {
  readonly x: number;
  readonly z: number;
  readonly innerMm: number;
  readonly outerMm: number;
  readonly kind: FruitKind;
  readonly weight: number;
}

/** How far a bush's fruit rolls beyond its crown; a sapling's crown is this share of its height. */
const BUSH_REACH = 1.3;
const SAPLING_CROWN = 0.32;
/** A big trunk's fruit lies within this many radii of its centre. */
const TRUNK_REACH = 4;
/** A clump of wild strawberries spreads this far (mm). */
const CLUMP_MM = 22;
/** Clear of a stem by this much (mm), so the ants can stand round the fruit. */
const STEM_CLEAR_MM = 6;

/**
 * The forest's bearing plants (M5-02f, ADR-0093): every fruit falls under the plant that bore
 * it, so a scout that found a bramble knows where the next blackberry will lie. Built once from
 * the forest's layout; a slot picks one plant in season, the more it bears the likelier.
 */
export class FruitBearers {
  readonly bearers: readonly FruitBearer[];
  readonly #balance: FruitBalance;
  /** What all the plants together drop when every one bears in full. */
  readonly #full: number;

  constructor(forest: ForestLayout | null, balance: FruitBalance) {
    this.#balance = balance;
    this.bearers = forest ? collect(forest, balance) : [];
    let full = 0;
    for (const b of this.bearers) full += b.weight;
    this.#full = full;
  }

  /**
   * A plant whose fruit is in season, the more it bears the likelier; null as often as the
   * season's fruit falls short of the fullest (in winter only a few fruits lie about).
   */
  pick(rng: Rng, season: Season): FruitBearer | null {
    const seasons = this.#balance.seasons;
    let total = 0;
    for (const b of this.bearers) total += b.weight * seasons[b.kind][season];
    let roll = rng.float() * this.#full;
    if (!(roll < total)) return null;
    for (const b of this.bearers) {
      roll -= b.weight * seasons[b.kind][season];
      if (roll < 0) return b;
    }
    return null;
  }

  /** A spot in `bearer`'s ring that `free` lets the fruit lie on, or null after `attempts`. */
  spotUnder(
    bearer: FruitBearer,
    rng: Rng,
    attempts: number,
    free: (x: number, z: number) => boolean,
  ): { x: number; z: number } | null {
    const { innerMm, outerMm } = bearer;
    for (let attempt = 0; attempt < attempts; attempt++) {
      const angle = rng.float() * 2 * Math.PI;
      const r = innerMm + (outerMm - innerMm) * Math.sqrt(rng.float());
      const x = bearer.x + Math.cos(angle) * r;
      const z = bearer.z + Math.sin(angle) * r;
      if (free(x, z)) return { x, z };
    }
    return null;
  }
}

function collect(forest: ForestLayout, balance: FruitBalance): FruitBearer[] {
  const w = balance.bearerWeight;
  const out: FruitBearer[] = [];
  for (const t of forest.trunks) {
    if (t.species !== 'oak') continue;
    const inner = t.radiusMm + STEM_CLEAR_MM * 3;
    out.push(ring(t, inner, t.radiusMm * TRUNK_REACH, FRUIT_OF.oak, w.trunk));
  }
  const sun = (thing: { readonly sunny?: boolean }) => (thing.sunny ? w.sunny : 1);
  for (const s of forest.saplings) {
    if (s.species === 'pine') continue;
    const inner = saplingTrunkMm(s.heightMm) + STEM_CLEAR_MM;
    const weight = w.sapling * sun(s);
    out.push(ring(s, inner, s.heightMm * SAPLING_CROWN, FRUIT_OF[s.species], weight));
  }
  for (const b of forest.bushes) {
    const inner = b.radiusMm * 0.8 + STEM_CLEAR_MM;
    out.push(ring(b, inner, b.radiusMm * BUSH_REACH, FRUIT_OF[b.species], w.bush * sun(b)));
  }
  for (const c of forest.flowerClumps) {
    if (c.species !== 'strawberry') continue;
    out.push(ring(c, 0, CLUMP_MM, FRUIT_OF.strawberry, w.clump * sun(c)));
  }
  return out;
}

function ring(
  at: { readonly x: number; readonly z: number },
  innerMm: number,
  outerMm: number,
  kind: FruitKind,
  weight: number,
): FruitBearer {
  return { x: at.x, z: at.z, innerMm, outerMm: Math.max(outerMm, innerMm + 4), kind, weight };
}
