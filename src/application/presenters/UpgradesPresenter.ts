import { UPGRADE_AREAS, type UpgradeArea, type UpgradeId } from '@domain/projects/Upgrade';
import type { UpgradeInfo, UpgradesInfo } from '../queries/upgradeAnswers';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

/** One area of the upgrades panel, with its upgrades (some areas fill in later steps). */
export interface UpgradeAreaRow {
  readonly area: UpgradeArea;
  readonly items: readonly UpgradeInfo[];
}

export interface UpgradesViewModel {
  /** False without a colony: the panel stays away. */
  readonly ready: boolean;
  readonly surplusSugarMg: number;
  readonly surplusProteinMg: number;
  readonly building: UpgradeId | null;
  /** The four areas, in the panel's order. */
  readonly areas: readonly UpgradeAreaRow[];
}

const NONE: UpgradesViewModel = {
  ready: false,
  surplusSugarMg: 0,
  surplusProteinMg: 0,
  building: null,
  areas: [],
};

/**
 * The upgrades panel (M2-08, ADR-0049): the surplus („Többlet”) and the upgrades by area, each
 * locked, open, waiting, being made or made. Starting one sends `StartProject`.
 */
export class UpgradesPresenter extends Presenter<UpgradesViewModel> {
  readonly #port: SimulationPort;
  #info: UpgradesInfo | null = null;

  constructor(port: SimulationPort) {
    super(NONE);
    this.#port = port;
  }

  /** The colony begins making upgrade `id`. */
  start(id: UpgradeId): void {
    this.#port.send({ type: 'StartProject', upgrade: id });
  }

  protected compute(previous: UpgradesViewModel): UpgradesViewModel {
    const info = this.#port.query({ type: 'Upgrades' });
    if (!info) return NONE;
    if (info === this.#info) return previous;
    this.#info = info;
    return {
      ready: true,
      surplusSugarMg: info.surplusSugarMg,
      surplusProteinMg: info.surplusProteinMg,
      building: info.building,
      areas: UPGRADE_AREAS.map((area) => ({
        area,
        items: info.items.filter((item) => item.area === area),
      })),
    };
  }
}
