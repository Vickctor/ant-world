import { MORTALITY_BALANCE } from '@content/balance/mortality';
import type { EventSink } from '../core/DomainEvent';
import type { Hashable, StateHasher } from '../core/StateHasher';
import { GrowthLevels } from '../growth/GrowthLevels';
import { ColonyProjects } from '../projects/ColonyProjects';
import type { Ant } from './Ant';
import { Brood } from './Brood';
import { ColonyRecord } from './ColonyRecord';
import { Corpses } from './Corpses';
import { Departed, type DepartureCause } from './Departed';
import { Hardship } from './Hardship';
import type { Population } from './Population';
import { Queen } from './Queen';
import { Rationing } from './Rationing';
import { Rearing } from './Rearing';
import { Stores } from './Stores';
import { Treasury } from './Treasury';
import { Waste } from './Waste';

/** A new queen being raised after the old one's death (M10-08, schema 67). */
export interface Succession {
  /** 0 … 1: how far the raising is. */
  progress: number;
  /** The chamber the new queen will live in (Zone.id): the old one's. */
  chamber: number;
}

/**
 * The ledgers of dying (M2-03) and of its life (M2-06); a colony without them starts with
 * none, its record with the workers it has.
 */
export interface ColonyLosses {
  readonly hardship?: Hardship;
  readonly corpses?: Corpses;
  readonly departed?: Departed;
  readonly record?: ColonyRecord;
  /** Its upgrades (M2-08). */
  readonly projects?: ColonyProjects;
  /** The forest's rare materials it keeps (M5-05a). */
  readonly treasury?: Treasury;
  /** The player's direction for its young (M8-01a). */
  readonly rearing?: Rearing;
  /** Its growth levels (MJ-02). */
  readonly growth?: GrowthLevels;
  /** How sparingly it eats (M10-02), and the winter chamber the player picked. */
  readonly rationing?: Rationing;
  readonly winterChoice?: number | null;
  readonly quarantine?: boolean;
  readonly succession?: Succession | null;
}

/**
 * The player's colony (docs/ARCHITECTURE.md "Kolónia"): its queen, its ants, its food stores,
 * its waste and its young (M2-01); how long it has gone hungry, its dead, and the ants the
 * player knew that are gone (M2-03); the most workers it had and how many hatched (M2-06).
 */
export class Colony implements Hashable {
  readonly population: Population;
  /** The food in the nest (M1-04). */
  readonly stores: Stores;
  /** What is left of the food, in the nest and on the midden (M1-10). */
  readonly waste: Waste;
  /** The young: eggs, larvae and pupae, in cohorts (M2-01). */
  readonly brood: Brood;
  /** Hunger and thirst behind it (M2-03). */
  readonly hardship: Hardship;
  /** The bodies not carried out or gone yet (M2-03). */
  readonly corpses: Corpses;
  /** The ants the player knew that died or left (M2-03). */
  readonly departed: Departed;
  /** Its life in numbers, for the closing page (M2-06). */
  readonly record: ColonyRecord;
  /** Its upgrades, made and under way (M2-08). */
  readonly projects: ColonyProjects;
  /** The forest's rare materials in its treasury (M5-05a). */
  readonly treasury: Treasury;
  /** The player's direction for its young: the pace of laying (M8-01a), and soldiers (M8-01b). */
  readonly rearing: Rearing;
  /** The growth levels it has reached (MJ-02). */
  readonly growth: GrowthLevels;
  #sizeVersion = -1;
  #workerSize = 1;
  /**
   * Workers resting as the reserve now, who eat less (M2-07g, ADR-0048). Not saved: the rules
   * work it out from the split at the start of every step (`RestingCount`).
   */
  restingWorkers = 0;
  /**
   * Workers that hold on whatever happens in the absence under way (MJ-01), 0 while the player is
   * here: at most a part of the colony is lost in one absence. Not saved: a save has none under way.
   */
  heldWorkers = 0;
  /**
   * The share of a summer's food the colony burns now, and the pace its ants age at (M4-02):
   * the rules set it each run for the warmest chamber's temperature; not saved.
   */
  appetite = 1;
  /**
   * The chamber the colony winters in, or −1 outside winter (M4-02b): the rules set it each run
   * from the season's soil; not saved. `winterRoom`: how many grown ants it has room for.
   */
  winterZone = -1;
  winterRoom = 0;
  /**
   * The winter chamber the queen and the young move to, or −1 (M10-02): the colony's winter
   * chamber when the player picked it or dug it for wintering; not saved.
   */
  winterHome = -1;
  /** The chamber the player picked to winter in (M10-02), or null: the warmest one. */
  winterChoice: number | null = null;
  /** The autumn's and the winter's food is kept back from the surplus (M10-02); not saved. */
  hoarding = false;
  /** Those at the mould keep to themselves (M10-03). */
  quarantine = false;
  /** The new queen being raised (M10-08); null without one under way. */
  succession: Succession | null = null;
  /** How sparingly it eats (M10-02). */
  readonly rationing: Rationing;

  constructor(
    population: Population,
    stores: Stores = new Stores({ sugar: 0, protein: 0, water: 0 }),
    waste: Waste = new Waste(),
    brood: Brood = new Brood(),
    losses: ColonyLosses = {},
  ) {
    requireOneQueen(population);
    this.population = population;
    this.stores = stores;
    this.waste = waste;
    this.brood = brood;
    this.hardship = losses.hardship ?? new Hardship();
    this.corpses = losses.corpses ?? new Corpses();
    this.departed = losses.departed ?? new Departed(MORTALITY_BALANCE.rememberedAnts);
    this.record = losses.record ?? new ColonyRecord({ peakWorkers: 0, hatched: 0 });
    this.record.see(this.workers);
    this.projects = losses.projects ?? new ColonyProjects();
    this.treasury = losses.treasury ?? new Treasury();
    this.rearing = losses.rearing ?? new Rearing();
    this.growth = losses.growth ?? new GrowthLevels();
    this.rationing = losses.rationing ?? new Rationing();
    this.winterChoice = losses.winterChoice ?? null;
    this.quarantine = losses.quarantine ?? false;
    this.succession = losses.succession ? { ...losses.succession } : null;
  }

  /**
   * How much its workers carry on average, 1 for workers of the usual size (M2-08): the time
   * away's hauling counts with it, as each live ant counts with its own.
   */
  get workerSize(): number {
    const population = this.population;
    if (population.version !== this.#sizeVersion) {
      this.#sizeVersion = population.version;
      let sum = 0;
      let n = 0;
      for (const ant of population.agents) {
        if (ant.caste !== 'worker') continue;
        sum += ant.size;
        n++;
      }
      this.#workerSize = n > 0 ? sum / n : 1;
    }
    return this.#workerSize;
  }

  /** How many workers it has. */
  get workers(): number {
    return this.population.countBy('worker');
  }

  /** Null once she is gone (and before a founding queen arrives, M4). */
  get queen(): Queen | null {
    for (const ant of this.population.agents) {
      if (ant instanceof Queen) return ant;
    }
    return null;
  }

  /** What lies in the nest to be carried out (mg): the waste and the bodies (M2-03). */
  get litterMg(): number {
    return this.waste.nestMg + this.corpses.nestMg;
  }

  /**
   * An ant is gone (M2-03, ADR-0035): it leaves the population; one that died leaves a body
   * of `massMg` for the work to lay down; one the player knew is remembered. Tells it, and
   * when the last ant is gone, that the colony has ended.
   */
  lose(ant: Ant, cause: DepartureCause, now: number, massMg: number, events: EventSink): void {
    if (!this.population.remove(ant.id)) return;
    if (cause !== 'farewell') this.corpses.add(ant.id, ant.caste, massMg, now);
    // Everybody knows the queen.
    const familiar = ant.familiar || ant.caste === 'queen';
    if (familiar) {
      this.departed.remember({
        id: ant.id,
        caste: ant.caste,
        name: ant.name,
        bornAt: ant.bornAt,
        leftAt: now,
        cause,
        life: ant.life.data(),
        favourite: ant.favourite,
      });
    }
    events.emit({
      type: 'AntDeparted',
      antId: ant.id,
      caste: ant.caste,
      cause,
      familiar,
      favourite: ant.favourite,
    });
    if (this.population.size === 0) events.emit({ type: 'ColonyEnded' });
  }

  hashInto(hasher: StateHasher): void {
    hasher
      .add(this.population)
      .add(this.stores)
      .add(this.waste)
      .add(this.brood)
      .add(this.hardship)
      .add(this.corpses)
      .add(this.departed)
      .add(this.record)
      .add(this.projects);
    // A colony without rare materials hashes as before them (M5-05a).
    if (this.treasury.totalMg > 0) hasher.add(this.treasury);
    // With nothing asked it hashes as before there was a choice (M8-01).
    if (!this.rearing.asBefore) hasher.add(this.rearing);
    hasher.add(this.growth);
    // …and as before the winter's directives (M10-02).
    if (this.rationing.level !== 'full') hasher.add(this.rationing);
    if (this.quarantine) hasher.string('quarantine');
    const { succession } = this;
    if (succession) hasher.float64(succession.progress).uint32(succession.chamber);
    if (this.winterChoice !== null) hasher.uint32(this.winterChoice);
  }
}

/** A queen ant is a `Queen`, and a colony has one of them at most. */
function requireOneQueen(population: Population): void {
  let queens = 0;
  for (const ant of population.agents) {
    if (ant.caste !== 'queen') continue;
    if (!(ant instanceof Queen)) throw new TypeError(`Ant ${ant.id} is a queen without a Queen`);
    queens++;
  }
  if (queens > 1) throw new RangeError('A colony has one queen at most');
}
