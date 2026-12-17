import {
  BROOD_STAGES,
  type Brood,
  type BroodSites,
  NO_SITE,
  STAGE_EGG,
  STAGE_LARVA,
  STAGE_PUPA,
} from '../colony/Brood';
import type { Hashable, StateHasher } from '../core/StateHasher';

/** The rescue of the young as plain data (schema 40, MS-07b). Garden time (ms). */
export interface SavedRescue {
  readonly sinceMs: number;
  /** The chamber the young are carried to (Zone.id). */
  readonly to: number;
  /** Where each stage belonged before: they go back there when it is over. */
  readonly sites: BroodSites;
  /** The colony began it by itself (the self-closing upgrade). */
  readonly byColony: boolean;
}

/**
 * The young carried down to the deepest safe chamber (MS-07b): while it lasts every stage
 * belongs there (`BroodSiting` holds), and the nest's workers carry them before anything else.
 * It ends an hour after the rain (`RescueSystem`), or when the player calls it off, and each
 * stage goes back where it belonged.
 */
export class BroodRescue implements Hashable {
  readonly sinceMs: number;
  readonly to: number;
  readonly sites: BroodSites;
  readonly byColony: boolean;

  constructor(saved: SavedRescue) {
    if (!Number.isInteger(saved.to) || saved.to < 0) {
      throw new RangeError(`Bad rescue chamber ${saved.to}`);
    }
    this.sinceMs = saved.sinceMs;
    this.to = saved.to;
    this.sites = { ...saved.sites };
    this.byColony = saved.byColony;
  }

  /** A rescue of `brood` to chamber `to`, from garden time `atMs`, keeping its sites. */
  static of(brood: Brood, to: number, atMs: number, byColony: boolean): BroodRescue {
    const sites = {
      egg: brood.siteOf(STAGE_EGG),
      larva: brood.siteOf(STAGE_LARVA),
      pupa: brood.siteOf(STAGE_PUPA),
    };
    return new BroodRescue({ sinceMs: atMs, to, sites, byColony });
  }

  /** Every stage belongs in the rescue's chamber. */
  hold(brood: Brood): void {
    for (let stage = 0; stage < BROOD_STAGES.length; stage++) {
      if (brood.siteOf(stage) !== this.to) brood.setSite(stage, this.to);
    }
  }

  /** Each stage belongs where it did before. */
  restore(brood: Brood): void {
    for (let stage = 0; stage < BROOD_STAGES.length; stage++) {
      brood.setSite(stage, this.sites[BROOD_STAGES[stage] ?? 'egg'] ?? NO_SITE);
    }
  }

  data(): SavedRescue {
    return {
      sinceMs: this.sinceMs,
      to: this.to,
      sites: { ...this.sites },
      byColony: this.byColony,
    };
  }

  hashInto(hasher: StateHasher): void {
    hasher.float64(this.sinceMs).uint32(this.to).bool(this.byColony);
    for (const stage of BROOD_STAGES) hasher.float64(this.sites[stage]);
  }
}
