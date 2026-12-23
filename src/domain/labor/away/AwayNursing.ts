import { BROOD_STAGES, type BroodStage } from '../../colony/Brood';
import { BroodChambers } from '../../colony/BroodChambers';
import type { Colony } from '../../colony/Colony';
import { queenNurses } from '../queenNurses';

/** Nursing while the colony is away (content/balance/labor.ts, away.ts). */
export interface NursingBalance {
  /** A nurse's round: filling its crop, walking to the young, feeding (ms). */
  readonly roundMs: number;
  /** Carrying young to the other brood chamber and coming back (ms). */
  readonly carryTripMs: number;
  /** At most this share of the nurses carries young at once (at least one). */
  readonly carryShare: number;
  /** How many young of each stage a nurse carries at once. */
  readonly carry: Readonly<Record<BroodStage, number>>;
  /** The queen's own nurses: they feed her, not the young. */
  readonly queenNurses: number;
}

/**
 * Nursing while the colony is away (M2-02, M2-05; ADR-0033): its effect is a rule already
 * (`Brood.care`, the nurses ÷ those wanted, as live), so only the count is told here, and the
 * feedings for the life stories. Carrying the young to their chamber is spatial work: the
 * carriers move packets of them at the pace of their trips, oldest cohort first, as live.
 */
export class AwayNursing {
  readonly #balance: NursingBalance;
  readonly #chambers: BroodChambers;
  /** Packets carried in part, for the next step. */
  #carryOwed = 0;

  constructor(balance: NursingBalance, chambers = BroodChambers.unlimited()) {
    this.#balance = balance;
    this.#chambers = chambers;
  }

  reset(): void {
    this.#carryOwed = 0;
  }

  /**
   * Tells the brood how many nurse (`available` workers stay in; the youngest nurse, as many as
   * wanted) and carries the young for `dtMs`. `rescuers`: while the young are rescued (MS-07b),
   * the workers in the nest, who all carry. Returns the feedings done (a fraction).
   */
  nurse(colony: Colony, available: number, wanted: number, dtMs: number, rescuers = 0): number {
    const nurses = Math.max(0, Math.min(wanted, available));
    const brood = colony.brood;
    brood.setNursing(nurses, wanted);
    const share = Math.max(1, Math.ceil(nurses * this.#balance.carryShare));
    const carriers = rescuers > 0 ? rescuers : nurses > 0 ? Math.min(nurses, share) : 0;
    this.#carry(colony, carriers, dtMs);
    if (brood.total <= 0) return 0;
    const feeding = Math.max(0, nurses - queenNurses(this.#balance.queenNurses, colony));
    return (feeding * dtMs) / this.#balance.roundMs;
  }

  /** The `carriers` move packets of young lying in the wrong chamber. */
  #carry(colony: Colony, carriers: number, dtMs: number): void {
    const brood = colony.brood;
    const b = this.#balance;
    const chambers = this.#chambers;
    if (carriers <= 0 || chambers.next(brood) < 0) {
      this.#carryOwed = 0;
      return;
    }
    let packets = this.#carryOwed + (carriers * dtMs) / b.carryTripMs;
    while (packets >= 1) {
      const k = chambers.next(brood);
      if (k < 0) break;
      const stage = brood.stageAt(k);
      const per = b.carry[BROOD_STAGES[stage] ?? 'egg'] * colony.projects.skills.broodLoad;
      const wanted = Math.min(Math.floor(packets) * per, chambers.atMost);
      const moved = brood.move(stage, brood.zoneAt(k), chambers.to, wanted);
      if (moved <= 0) break;
      packets -= Math.ceil(moved / per);
    }
    this.#carryOwed = chambers.next(brood) >= 0 ? Math.max(0, Math.min(packets, 1)) : 0;
  }
}
