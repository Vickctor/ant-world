import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import { type Brood, STAGE_EGG, STAGE_LARVA } from '../colony/Brood';
import type { Colony } from '../colony/Colony';
import type { NeedsEvaluator } from '../colony/NeedsEvaluator';
import type { LayingPace } from '../colony/Rearing';
import { type BioMs, MS_PER_DAY, MS_PER_HOUR, mg } from '../core/units';
import type { QueenAgeing } from '../difficulty/DifficultyPolicy';
import type { GrowthBalance } from '../growth/GrowthLevels';
import { atLevel } from '../projects/Upgrade';
import type { LayingData, SpeciesProfile } from '../species/SpeciesProfile';
import { chamberTemperature } from './chamberTemperature';
import { type MeterFactor, meterFactor } from './meterFactor';
import type { ClimateNow, Rule, RuleContext } from './Rule';
import type { SugarPlenty } from './SugarPlenty';

const EGG_FOOD = ['sugar', 'protein'] as const;

/** What the queen's laying answers to (content/balance/brood.ts). */
export interface LayingBalance {
  readonly batchHours: number;
  readonly laying: {
    readonly protein: MeterFactor;
    readonly sugar: MeterFactor;
    readonly water: MeterFactor;
    readonly humidity: MeterFactor;
    /** The nurses' care (M2-02), as a meter: the share of the nurses wanted, times 100. */
    readonly care: MeterFactor;
    readonly broodPerWorkerHalf: number;
    /** The player's pace (M8-01a), and what an egg above the usual costs (mg). */
    readonly pace: Readonly<Record<LayingPace, number>>;
    readonly extraEggMg: Readonly<Record<'sugar' | 'protein', number>>;
  };
}

/** The room in the nest, as the laying sees it (NestRoom). */
export interface LayingRoom {
  /** The laying in a nest with `ants` grown ants: 1 when empty, 0 when full. */
  layingFactor(ants: number): number;
}

/** The room for the young, as the laying sees it (BroodChambers). */
export interface NurseryRoom {
  /** The laying with `brood` in the brood chambers: 1 until they get crowded, 0 when full. */
  layingFactor(brood: Brood): number;
  /** Whether young lie in chamber `zone`: elsewhere she does not lay her eggs down (M8-21). */
  keeps?(zone: number): boolean;
}

/**
 * The laying now and what it is made of; every factor 0 … 1 but `size` (eggs a day), `favour`,
 * `plenty` and `pace`.
 */
export interface LayingFactors {
  /** Eggs a day her colony's size calls for. */
  size: number;
  /** Her age: coming into lay, in her prime, or old. */
  age: number;
  protein: number;
  sugar: number;
  water: number;
  humidity: number;
  /** The brood chamber's warmth, relative to the species' reference temperature. */
  warmth: number;
  /** The nurses' load: eggs and larvae per worker. */
  load: number;
  /** How well the nurses keep up with the young and feed her (M2-02). */
  care: number;
  /** Room in the nest for the grown ants (M2-07: from its cavities, a soft curve). */
  room: number;
  /** Room for the young in the brood chambers (M3-02c). */
  crowding: number;
  /** Her condition (M2-03): a long famine or drought weakens her. */
  health: number;
  /** Her extra ration, once the colony gives her it (M2-08): 1 without. */
  favour: number;
  /** The player's pace (M8-01a): 1 at the usual one; above it, as far as she is fed for it. */
  pace: number;
  /** The colony's ration (M10-02): 1 when it eats its fill. */
  ration: number;
  /** Its growth levels (MJ-02): less while it lacks what a colony of its size needs. */
  growth: number;
  /** Plenty of sugar (M8-25): 1 without. */
  plenty: number;
  /** Eggs a biological day: the product of them all; 0 without a queen. */
  perDay: number;
}

/**
 * Before the rule's first step, right after the game has loaded: nothing is known to hold her
 * back yet, so the queen's page tells of no reason (M11-06).
 */
export function emptyLayingFactors(): LayingFactors {
  return {
    size: 1,
    age: 1,
    protein: 1,
    sugar: 1,
    water: 1,
    humidity: 1,
    warmth: 1,
    load: 1,
    care: 1,
    room: 1,
    crowding: 1,
    health: 1,
    favour: 1,
    pace: 1,
    ration: 1,
    growth: 1,
    plenty: 1,
    perDay: 0,
  };
}

/** What the factors are worked out from. */
export interface LayingInput {
  readonly colony: Colony;
  /** The mode's queen ageing (M2-07d); null: the species' curve. */
  readonly difficulty: { readonly queenAgeing: QueenAgeing | null };
  readonly species: SpeciesProfile;
  readonly climate: ClimateNow | null;
  readonly bioMs: BioMs;
}

/**
 * The queen lays (M2-01, ADR-0031). As the owner asked, the rate is not a multiple of the
 * colony's size: a slow constant laying grows towards a ceiling as the workers grow, and it
 * answers to everything a real queen does: her age, the protein, sugar and water in the
 * stores, the brood chamber's humidity and warmth, how many young each worker already has to
 * nurse, how well the nurses keep up and feed her (M2-02), the room in the nest and in the
 * brood chambers (M3-02c), and her own condition after a long famine (M2-03). The season joins with M4.
 *
 * The eggs are counted as an expected value: the fraction of an egg carries over in the
 * brood's laying credit, so many short steps lay what one long one does.
 */
export class QueenLaying implements Rule {
  readonly id = 'laying';
  readonly #balance: LayingBalance;
  readonly #room: LayingRoom;
  readonly #needs: NeedsEvaluator;
  readonly #nursery: NurseryRoom | null;
  readonly #levels: GrowthBalance | null;
  readonly #plenty: SugarPlenty | null;
  /** The factors of the last run, for the debug panel. */
  readonly last = emptyLayingFactors();

  /**
   * `nursery` null: the young always have room (the rules' tests); `levels` null: nothing holds
   * the colony's growth (kid mode); `plenty` null: it makes nothing of a plenty of sugar.
   */
  constructor(
    balance: LayingBalance,
    room: LayingRoom,
    needs: NeedsEvaluator,
    nursery: NurseryRoom | null = null,
    levels: GrowthBalance | null = null,
    plenty: SugarPlenty | null = null,
  ) {
    this.#balance = balance;
    this.#room = room;
    this.#needs = needs;
    this.#nursery = nursery;
    this.#levels = levels;
    this.#plenty = plenty;
  }

  /** Works the laying out into `out` (the debug panel shows it). */
  factors(input: LayingInput, out: LayingFactors): LayingFactors {
    const { colony, species, climate } = input;
    const queen = colony.queen;
    const { population, brood } = colony;
    const b = this.#balance.laying;
    const workers = population.countBy('worker');
    const lay = species.laying;
    out.size =
      lay.minPerDay + ((lay.maxPerDay - lay.minPerDay) * workers) / (workers + lay.halfWorkers);
    const days = queen ? (input.bioMs - queen.bornAt) / MS_PER_DAY : 0;
    out.age = queen ? ageFactor(days, lay, input.difficulty.queenAgeing ?? lay) : 0;
    const needs = this.#needs;
    out.protein = meterFactor(needs.levelOf(colony, 'protein'), b.protein);
    out.sugar = meterFactor(needs.levelOf(colony, 'sugar'), b.sugar);
    out.water = meterFactor(needs.levelOf(colony, 'water'), b.water);
    out.humidity = meterFactor(
      needs.humidityOf(climate ? climate.broodMoisture : null),
      b.humidity,
    );
    // Her own chamber's warmth (M4-02): the soil's at its depth.
    out.warmth = Math.min(
      1,
      species.thermalRate(chamberTemperature(climate, queen?.chamber ?? 0, species)),
    );
    const young = brood.count(STAGE_EGG) + brood.count(STAGE_LARVA);
    const load = young / Math.max(1, workers) / b.broodPerWorkerHalf;
    out.load = 1 / (1 + load * load);
    out.care = meterFactor(brood.care * 100, b.care);
    out.room = this.#room.layingFactor(population.size);
    out.crowding = this.#nursery?.layingFactor(brood) ?? 1;
    out.health = queen ? queen.condition : 0;
    const care = colony.projects.level('queenCare');
    const boost = atLevel(UPGRADE_BALANCE.upgrades.queenCare.layBoost, care, 0);
    out.favour = 1 + boost * colony.projects.queenFed;
    out.pace = b.pace[colony.rearing.pace];
    out.ration = colony.rationing.laying;
    out.growth = this.#levels
      ? colony.growth.layingFactor(population.size + brood.total, this.#levels)
      : 1;
    out.plenty = this.#plenty?.laying(colony) ?? 1;
    out.perDay = queen ? product(out) : 0;
    return out;
  }

  apply(context: RuleContext, dtBio: BioMs): void {
    if (dtBio <= 0) return;
    const { brood } = context.colony;
    const factors = this.factors(context, this.last);
    if (!(factors.perDay > 0)) return;
    this.#feedForPace(context, factors, dtBio / MS_PER_DAY);
    const credit = brood.layCredit + (factors.perDay * dtBio) / MS_PER_DAY;
    const eggs = Math.floor(credit);
    // She lays in her chamber, or on the eggs' pile when she is out for a walk (M8-21). With no
    // room for another cohort the eggs are lost (in practice never: ADR-0031).
    const queen = context.colony.queen;
    if (queen) {
      const pile = brood.siteOf(STAGE_EGG);
      const here = pile < 0 || (this.#nursery?.keeps?.(queen.chamber) ?? true);
      const zone = here ? queen.chamber : pile;
      brood.lay(eggs, context.bioMs, this.#balance.batchHours * MS_PER_HOUR, zone);
    }
    brood.layCredit = credit - eggs;
  }

  /**
   * The nurses feed her for the eggs above the usual pace (M8-01a), from the stores; short of
   * it she lays only as many more as they could feed her for.
   */
  #feedForPace(context: RuleContext, out: LayingFactors, days: number): void {
    if (out.pace <= 1) return;
    const { colony, difficulty } = context;
    const { extraEggMg } = this.#balance.laying;
    const usual = out.perDay / out.pace;
    const extra = (out.perDay - usual) * days * difficulty.consumptionScale;
    let fed = 1;
    for (const resource of EGG_FOOD) {
      const need = extra * extraEggMg[resource];
      if (need > 0) fed = Math.min(fed, colony.stores.withdraw(resource, mg(need)) / need);
    }
    out.pace = 1 + (out.pace - 1) * fed;
    out.perDay = usual * out.pace;
  }
}

/**
 * A queen of `days`: coming into full lay, in her prime, laying less in old age; `old` is the
 * decline (the species' curve, or the mode's visible one, M2-07d).
 */
export function ageFactor(days: number, lay: LayingData, old: QueenAgeing = lay): number {
  if (days < lay.primeDays) {
    return lay.youngShare + ((1 - lay.youngShare) * Math.max(0, days)) / lay.primeDays;
  }
  if (days <= old.declineFromDays) return 1;
  if (days >= old.declineToDays) return old.floor;
  return (
    1 - ((1 - old.floor) * (days - old.declineFromDays)) / (old.declineToDays - old.declineFromDays)
  );
}

/** Every factor together: eggs a day. */
function product(f: LayingFactors): number {
  const body = f.size * f.health * f.age * f.warmth;
  const stores = f.protein * f.sugar * f.water * f.humidity;
  const asked = f.favour * f.pace * f.ration * f.growth * f.plenty;
  return body * stores * f.load * f.care * f.room * f.crowding * asked;
}
