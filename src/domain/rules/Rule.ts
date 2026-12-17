import type { WeatherKind } from '../climate/Weather';
import type { Colony } from '../colony/Colony';
import type { EventSink } from '../core/DomainEvent';
import type { BioMs } from '../core/units';
import type { DifficultyPolicy } from '../difficulty/DifficultyPolicy';
import type { SpeciesProfile } from '../species/SpeciesProfile';

/** The weather and the nest's moisture now (M1-09), for the rules that feel them. */
export interface ClimateNow {
  readonly weather: WeatherKind;
  /** The mean moisture of the nest's chambers, 0 … 1. */
  readonly nestMoisture: number;
  /**
   * The moisture the eggs and larvae feel, 0 … 1 (M2-01): from M2-02 that of the chambers
   * they lie in (`MoistureRules.nursery`).
   */
  readonly broodMoisture: number;
  /** Each zone's moisture, by Zone.id (M2-02: where the young should lie). */
  readonly zoneMoisture: Float64Array;
  /**
   * Each zone's temperature (°C), by Zone.id (M4-02, ADR-0080): the soil's at its depth; before
   * the seasons, a summer nest's by the weather.
   */
  readonly zoneC?: Float64Array;
}

/** What a rule reads and writes: the colony's ledger, its species, and the climate. */
export interface RuleContext {
  readonly colony: Colony;
  readonly species: SpeciesProfile;
  /** The game's mode (M2-03): how much the colony uses, and what an empty store does to it. */
  readonly difficulty: DifficultyPolicy;
  /** Null without a garden (the measurement scene, older tests). */
  readonly climate: ClimateNow | null;
  /** Biological time now (M2-01: when eggs are laid and ants hatch). */
  readonly bioMs: BioMs;
  /** Where the rules tell what happened (M2-01: a worker hatched). */
  readonly events: EventSink;
  /**
   * The chamber the young are being rescued to (MS-07b, Zone.id): while there is one, every
   * stage belongs there. Absent or −1: no rescue.
   */
  readonly rescueTo?: number;
}

/**
 * A rule of the colony's biology (docs/ARCHITECTURE.md "Szabályok"). Rules write only the
 * ledger (stores, brood, population…), run in a fixed order, and are step-size independent:
 * one step of 300 s gives what 300 steps of 1 s give, so the same code serves live play and
 * the catch-up after an absence.
 */
export interface Rule {
  readonly id: string;
  apply(context: RuleContext, dtBio: BioMs): void;
}
