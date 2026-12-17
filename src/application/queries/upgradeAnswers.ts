import type { Colony } from '@domain/colony/Colony';
import type { MilestoneTracker } from '@domain/progress/MilestoneTracker';
import type { SurplusLedger } from '@domain/projects/SurplusLedger';
import {
  type GateFacts,
  gateOpen,
  UPGRADE_IDS,
  type UpgradeArea,
  type UpgradeGate,
  type UpgradeId,
  type UpgradeMaking,
  upgradeCost,
} from '@domain/projects/Upgrade';

/** Where an upgrade stands for the player. */
export type UpgradeState = 'locked' | 'open' | 'waiting' | 'building' | 'done';

/** One upgrade on the panel (M2-08). */
export interface UpgradeInfo {
  readonly id: UpgradeId;
  readonly area: UpgradeArea;
  /**
   * `locked`: its stamp is not earned yet (or the entrance not sealed in rain); `open`: it can be started; `waiting`: another is
   * under way; `building`: being made; `done`: made.
   */
  readonly state: UpgradeState;
  /** How far it is, 0 … 1. */
  readonly progress: number;
  readonly gate: UpgradeGate;
  /** Made from the surplus, or of soil by the ants' trips (M3-02b). */
  readonly by: UpgradeMaking;
  /** The material it takes, mg. */
  readonly sugarMg: number;
  readonly proteinMg: number;
  readonly workerDays: number;
}

/** The upgrades panel (M2-08): the surplus, and every upgrade in the panel's order. */
export interface UpgradesInfo {
  /** The surplus („Többlet”), mg, to 0.01 mg. */
  readonly surplusSugarMg: number;
  readonly surplusProteinMg: number;
  readonly building: UpgradeId | null;
  readonly items: readonly UpgradeInfo[];
}

const round = (mg: number) => Math.round(mg * 100) / 100;

/** The upgrades as the port answers them: the same object while nothing changed. */
export class UpgradeAnswers {
  readonly #ledger: SurplusLedger;
  #info: UpgradesInfo | null = null;
  #key = '';

  constructor(ledger: SurplusLedger) {
    this.#ledger = ledger;
  }

  info(colony: Colony, stamps: MilestoneTracker | null, rainSealed = false): UpgradesInfo {
    const projects = colony.projects;
    const facts: GateFacts = { stamps, rainSealed };
    const sugar = round(this.#ledger.surplusMg(colony, 'sugar'));
    const protein = round(this.#ledger.surplusMg(colony, 'protein'));
    let key = `${sugar}|${protein}|${projects.building}`;
    for (const id of UPGRADE_IDS) {
      const open = gateOpen(upgradeCost(id).gate, facts) ? 1 : 0;
      key += `|${Math.floor(projects.progressOf(id) * 1000)}${open}`;
    }
    if (this.#info && key === this.#key) return this.#info;
    this.#key = key;
    this.#info = {
      surplusSugarMg: sugar,
      surplusProteinMg: protein,
      building: projects.building,
      items: UPGRADE_IDS.map((id) => this.#item(colony, facts, id)),
    };
    return this.#info;
  }

  #item(colony: Colony, facts: GateFacts, id: UpgradeId): UpgradeInfo {
    const projects = colony.projects;
    const cost = upgradeCost(id);
    let state: UpgradeState = 'open';
    if (projects.done(id)) state = 'done';
    else if (projects.building === id) state = 'building';
    else if (!gateOpen(cost.gate, facts)) state = 'locked';
    else if (projects.building !== null) state = 'waiting';
    return {
      id,
      area: cost.area,
      state,
      progress: projects.progressOf(id),
      gate: cost.gate,
      by: cost.by,
      sugarMg: cost.cost.sugar,
      proteinMg: cost.cost.protein,
      workerDays: cost.workerDays,
    };
  }
}
