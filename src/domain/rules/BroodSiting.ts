import { BROOD_STAGES, NO_SITE, STAGE_PUPA } from '../colony/Brood';
import type { Rule, RuleContext } from './Rule';

/** Where the young like to lie (content/balance/brood.ts `siting`), soil moisture 0 … 1. */
export interface SitingBalance {
  /** Eggs and larvae: the wettest chamber, but none wetter than this (waterlogged). */
  readonly wetMax: number;
  /** Pupae: the driest chamber, but none drier than this (the cocoons would dry out). */
  readonly dryMin: number;
  /** The colony moves its young only when the new chamber is this much better. */
  readonly margin: number;
}

/**
 * Where each stage of the young belongs (M2-02, ADR-0032): ant brood needs damp air, but each
 * stage its own. Eggs and larvae dry out easily, so they belong in the wettest brood chamber
 * that is not waterlogged; pupae in their cocoons keep in the drier one, where they do not
 * mould. The colony moves a stage only when the other chamber is clearly better (`margin`),
 * so the nurses do not carry the young to and fro with every shower. The rule only chooses;
 * the nurses carry them there (`NpcBrain`).
 *
 * The first time, every stage belongs where the queen lives. Without weather (the measurement
 * scene, older tests) the young stay where they are. A choice, not a rate: the same in any
 * step size.
 */
export class BroodSiting implements Rule {
  readonly id = 'siting';
  readonly #balance: SitingBalance;
  readonly #zones: readonly number[];

  /** `zones`: the brood chambers (Zone.id), where the young may lie. */
  constructor(balance: SitingBalance, zones: readonly number[]) {
    if (!(balance.dryMin <= balance.wetMax && balance.margin >= 0)) {
      throw new RangeError('Bad brood siting balance');
    }
    this.#balance = balance;
    this.#zones = zones;
  }

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
  apply(context: RuleContext): void {
    const { colony, climate } = context;
    const zones = this.#zones;
    if (zones.length === 0) return;
    const brood = colony.brood;
    const home = colony.queen?.chamber ?? zones[0] ?? 0;
    for (let stage = 0; stage < BROOD_STAGES.length; stage++) {
      let site = brood.siteOf(stage);
      if (site === NO_SITE || !zones.includes(site)) {
        site = zones.includes(home) ? home : (zones[0] ?? home);
        brood.setSite(stage, site);
      }
      if (!climate || zones.length < 2) continue;
      const best = this.#best(climate.zoneMoisture, stage === STAGE_PUPA);
      if (best === site) continue;
      const wet = climate.zoneMoisture;
      const gain = Math.abs((wet[best] ?? 0) - (wet[site] ?? 0));
      if (gain >= this.#balance.margin || !this.#suits(wet[site] ?? 0, stage === STAGE_PUPA)) {
        brood.setSite(stage, best);
      }
    }
  }

  /** The best chamber: the wettest that is not too wet, or for pupae the driest not too dry. */
  #best(moisture: Float64Array, dry: boolean): number {
    let best = -1;
    let bestValue = 0;
    let fallback = -1;
    let fallbackValue = 0;
    for (const zone of this.#zones) {
      const m = moisture[zone] ?? 0;
      // With none that suits, the one nearest to suiting.
      const miss = dry ? this.#balance.dryMin - m : m - this.#balance.wetMax;
      if (fallback < 0 || miss < fallbackValue) {
        fallback = zone;
        fallbackValue = miss;
      }
      if (!this.#suits(m, dry)) continue;
      const value = dry ? -m : m;
      if (best < 0 || value > bestValue) {
        best = zone;
        bestValue = value;
      }
    }
    return best >= 0 ? best : fallback;
  }

  #suits(moisture: number, dry: boolean): boolean {
    return dry ? moisture >= this.#balance.dryMin : moisture <= this.#balance.wetMax;
  }
}
