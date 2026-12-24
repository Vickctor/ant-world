import { BROOD_STAGES, type Brood, NO_SITE, STAGE_PUPA } from '../colony/Brood';
import type { SunChamber } from '../nest/SunChamber';
import type { ClimateNow, Rule, RuleContext } from './Rule';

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
 * The sun chamber (M3-02b, ADR-0057) is the pupae's while it is not too dry there: its warmth
 * brings them on. In a heat wave they leave it. Eggs and larvae are never sited there.
 *
 * While the young are rescued (MS-07b) every stage belongs in the rescue's chamber, whatever
 * its purpose; the rule only holds them there. So does a winter chamber the player picked or
 * dug (M10-02) while the colony winters.
 *
 * The first time, every stage belongs where the queen lives. Without weather (the measurement
 * scene, older tests) the young stay where they are. A choice, not a rate: the same in any
 * step size.
 */
export class BroodSiting implements Rule {
  readonly id = 'siting';
  readonly #balance: SitingBalance;
  readonly #zones: readonly number[];
  readonly #sun: SunChamber | null;

  /**
   * `zones`: the brood chambers (Zone.id), where the young may lie; `sun`: the one under the
   * flat stone, once it is dug.
   */
  constructor(balance: SitingBalance, zones: readonly number[], sun: SunChamber | null = null) {
    if (!(balance.dryMin <= balance.wetMax && balance.margin >= 0)) {
      throw new RangeError('Bad brood siting balance');
    }
    this.#balance = balance;
    this.#zones = zones;
    this.#sun = sun;
  }

  apply(context: RuleContext): void {
    const { colony, climate, rescueTo = NO_SITE } = context;
    const brood = colony.brood;
    // Rescued (MS-07b), or wintering in a chamber of its own (M10-02): all lie there.
    const held = rescueTo !== NO_SITE ? rescueTo : colony.winterHome;
    if (held !== NO_SITE && held >= 0) {
      this.#hold(brood, held);
      return;
    }
    if (this.#zones.length === 0) return;
    const home = colony.queen?.chamber ?? this.#zones[0] ?? 0;
    for (let stage = 0; stage < BROOD_STAGES.length; stage++) {
      const site = this.#settled(brood, stage, home);
      if (!climate || this.#zones.length < 2) continue;
      const better = this.#better(climate, stage === STAGE_PUPA, site);
      if (better !== site) brood.setSite(stage, better);
    }
  }

  /** Every stage lies in chamber `zone` (rescued, or wintering). */
  #hold(brood: Brood, zone: number): void {
    for (let stage = 0; stage < BROOD_STAGES.length; stage++) {
      if (brood.siteOf(stage) !== zone) brood.setSite(stage, zone);
    }
  }

  /** Where `stage` belongs so far; the first time, where the queen lives (`home`). */
  #settled(brood: Brood, stage: number, home: number): number {
    const site = brood.siteOf(stage);
    if (site !== NO_SITE && this.#zones.includes(site)) return site;
    const first = this.#zones.includes(home) ? home : (this.#zones[0] ?? home);
    brood.setSite(stage, first);
    return first;
  }

  /** Where the stage should go from `site`: `site` itself unless another is clearly better. */
  #better(climate: ClimateNow, pupae: boolean, site: number): number {
    const moisture = climate.zoneMoisture;
    const sunny = pupae ? (this.#sun?.pupaeIn(climate.weather) ?? -1) : -1;
    if (sunny >= 0 && this.#suits(moisture[sunny] ?? 0, true)) return sunny;
    const best = this.#best(moisture, pupae);
    if (best === site) return site;
    const gain = Math.abs((moisture[best] ?? 0) - (moisture[site] ?? 0));
    const leaves = site === this.#sun?.zone || !this.#suits(moisture[site] ?? 0, pupae);
    return leaves || gain >= this.#balance.margin ? best : site;
  }

  /**
   * The best chamber: the wettest that is not too wet, or for pupae the driest not too dry;
   * with none that suits, the one nearest to suiting.
   */
  #best(moisture: Float64Array, dry: boolean): number {
    let best = this.#zones[0] ?? -1;
    let bestScore = Number.NEGATIVE_INFINITY;
    for (const zone of this.#zones) {
      // The sun chamber is the pupae's, for its warmth, not for its moisture.
      if (zone === this.#sun?.zone) continue;
      const score = this.#score(moisture[zone] ?? 0, dry);
      if (score > bestScore) {
        best = zone;
        bestScore = score;
      }
    }
    return best;
  }

  /** How well a chamber of moisture `m` suits: above 0 when it does, 0 or less when not. */
  #score(m: number, dry: boolean): number {
    if (this.#suits(m, dry)) return 2 + (dry ? -m : m);
    return dry ? m - this.#balance.dryMin : this.#balance.wetMax - m;
  }

  #suits(moisture: number, dry: boolean): boolean {
    return dry ? moisture >= this.#balance.dryMin : moisture <= this.#balance.wetMax;
  }
}
