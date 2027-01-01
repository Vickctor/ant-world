import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import type { Colony } from '@domain/colony/Colony';
import type { MaterialAmounts, RarePrice } from '@domain/colony/Treasury';
import type { GrowthBalance } from '@domain/growth/GrowthLevels';
import type { ColonyProjects } from '@domain/projects/ColonyProjects';
import type { SurplusLedger } from '@domain/projects/SurplusLedger';
import {
  levelCost,
  openLevels,
  UPGRADE_IDS,
  type UpgradeBranch,
  type UpgradeGate,
  type UpgradeId,
  type UpgradeMaking,
  upgradeDefinition,
} from '@domain/projects/Upgrade';
import { type GateFacts, openFor, parentDone } from '@domain/projects/upgradeGates';
import type { Simulation } from '@domain/sim/Simulation';
import type { Season } from '@domain/time/Season';
import { MATERIAL_KINDS, type MaterialKind } from '@domain/world/FoodItem';
import { type GrowthInfo, growthInfo } from '../growthInfo';

/**
 * Where an upgrade stands for the player: `locked` until its parent's first level and its gate;
 * `open` to begin its next level; `waiting` while another is under way; `building`; `done` when
 * every level that can be made now is made.
 */
export type UpgradeState = 'locked' | 'open' | 'waiting' | 'building' | 'done';

/** What the next level asks for. */
export interface LevelPrice {
  /** Made from the surplus, or of soil by the ants' trips (M3-02b). */
  readonly by: UpgradeMaking;
  /** The material it takes, mg. */
  readonly sugarMg: number;
  readonly proteinMg: number;
  readonly workerDays: number;
  readonly points: number;
  /** The rare materials it takes from the treasury (M5-05b). */
  readonly rare: readonly { readonly kind: MaterialKind; readonly mg: number }[];
}

/** One upgrade of the tree (M2-08; levels and the tree M5-04, ADR-0094). */
export interface UpgradeInfo {
  readonly id: UpgradeId;
  readonly branch: UpgradeBranch;
  readonly parent: UpgradeId | null;
  readonly state: UpgradeState;
  /** The levels made, all its levels, and those that can be made now. */
  readonly level: number;
  readonly levels: number;
  readonly openLevels: number;
  /** How far the next level is, 0 … 1. */
  readonly progress: number;
  /** What opens it, and whether that is met; whether its parent has its first level. */
  readonly gate: UpgradeGate;
  readonly gateOpen: boolean;
  readonly parentDone: boolean;
  /** The next level's price; for a made one, the last level's. */
  readonly next: LevelPrice;
}

/** The upgrades sheet (M2-08): the surplus, the points, what the gates read, every upgrade. */
export interface UpgradesInfo {
  /** The surplus („Többlet”), mg, to 0.01 mg. */
  readonly surplusSugarMg: number;
  readonly surplusProteinMg: number;
  /** The upgrade points not spent yet (M5-04). */
  readonly points: number;
  /** How many more observations until the next point one of them gives. */
  readonly observationsLeft: number;
  /** The rare materials in the treasury (mg; M5-05b). */
  readonly materials: MaterialAmounts;
  /** The colony's workers and the season now, for what the gates still miss. */
  readonly workers: number;
  readonly season: Season | null;
  readonly building: UpgradeId | null;
  readonly items: readonly UpgradeInfo[];
}

const round = (mg: number) => Math.round(mg * 100) / 100;

/** The upgrades as the port answers them: the same object while nothing changed. */
export class UpgradeAnswers {
  readonly #ledger: SurplusLedger;
  readonly #levels: GrowthBalance | null;
  #info: UpgradesInfo | null = null;
  #key = '';

  constructor(ledger: SurplusLedger, levels: GrowthBalance | null = null) {
    this.#ledger = ledger;
    this.#levels = levels;
  }

  /** The colony's next growth level (MJ-02); null in a mode without. */
  growth(colony: Colony, sim: Simulation): GrowthInfo | null {
    return this.#levels && growthInfo(colony, sim, this.#levels);
  }

  /** `observed`: how many observations the player has made. */
  info(colony: Colony, facts: GateFacts, points: number, observed = 0): UpgradesInfo {
    const projects = colony.projects;
    const sugar = round(this.#ledger.surplusMg(colony, 'sugar'));
    const protein = round(this.#ledger.surplusMg(colony, 'protein'));
    const materials = colony.treasury.toData();
    const every = UPGRADE_BALANCE.pointsFrom.observationsPerPoint;
    const observationsLeft = every - (observed % every);
    const key = `${observationsLeft}|${rareKey(materials)}|${sugar}|${protein}|${points}|${facts.workers}|${facts.season}|${keyOf(projects, facts)}`;
    if (this.#info && key === this.#key) return this.#info;
    this.#key = key;
    this.#info = {
      surplusSugarMg: sugar,
      surplusProteinMg: protein,
      points,
      observationsLeft,
      materials,
      workers: facts.workers,
      season: facts.season,
      building: projects.building,
      items: UPGRADE_IDS.map((id) => item(projects, facts, id)),
    };
    return this.#info;
  }
}

/** What the answer is made of, as text: it changes when the answer would. */
function keyOf(projects: ColonyProjects, facts: GateFacts): string {
  let key = `${projects.building}`;
  for (const id of UPGRADE_IDS) {
    const open = openFor(id, facts) ? 1 : 0;
    key += `|${projects.level(id)}${open}${Math.floor(projects.progressOf(id) * 1000)}`;
  }
  return key;
}

function rareKey(amounts: MaterialAmounts): string {
  let key = '';
  for (const kind of MATERIAL_KINDS) key += `${round(amounts[kind])};`;
  return key;
}

function rareOf(price: RarePrice): LevelPrice['rare'] {
  return MATERIAL_KINDS.flatMap((kind) => {
    const mg = price[kind] ?? 0;
    return mg > 0 ? [{ kind, mg }] : [];
  });
}

function item(projects: ColonyProjects, facts: GateFacts, id: UpgradeId): UpgradeInfo {
  const definition = upgradeDefinition(id);
  const level = projects.level(id);
  const open = openLevels(id);
  const gate = openFor(id, facts);
  const parent = parentDone(id, projects);
  let state: UpgradeState = 'open';
  if (projects.building === id) state = 'building';
  else if (level >= open) state = 'done';
  else if (level === 0 && !(gate && parent)) state = 'locked';
  else if (projects.building !== null) state = 'waiting';
  const price = levelCost(id, Math.min(level + 1, definition.levels));
  return {
    id,
    branch: definition.branch,
    parent: definition.parent,
    state,
    level,
    levels: definition.levels,
    openLevels: open,
    progress: projects.progressOf(id),
    gate: definition.gate,
    gateOpen: gate,
    parentDone: parent,
    next: {
      by: price.by,
      sugarMg: price.cost.sugar,
      proteinMg: price.cost.protein,
      workerDays: price.workerDays,
      points: price.points,
      rare: rareOf(price.rare),
    },
  };
}
