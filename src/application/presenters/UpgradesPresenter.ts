import { type MaterialAmounts, NO_MATERIALS } from '@domain/colony/Treasury';
import {
  UPGRADE_TREES,
  type UpgradeBranch,
  type UpgradeId,
  type UpgradeTree,
} from '@domain/projects/Upgrade';
import type { Season } from '@domain/time/Season';
import type { UpgradeInfo, UpgradesInfo } from '../queries/upgradeAnswers';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

/** One upgrade in its branch's column: how deep in the tree it sits, and whether it is paid. */
export interface UpgradeNode extends UpgradeInfo {
  readonly depth: number;
  /** Whether the points are there for its next level. */
  readonly affordable: boolean;
}

/** One branch of the tree, parents before their children (M5-04, ADR-0094). */
export interface UpgradeColumn {
  /** Which tree it is of: the colony's or the ants' own (M5-04b). */
  readonly tree: UpgradeTree;
  readonly branch: UpgradeBranch;
  readonly nodes: readonly UpgradeNode[];
}

export interface UpgradesViewModel {
  /** False without a colony: the sheet stays away. */
  readonly ready: boolean;
  readonly surplusSugarMg: number;
  readonly surplusProteinMg: number;
  readonly building: UpgradeId | null;
  /** The upgrade points to spend (M5-04: the levels' price). */
  readonly points: number;
  /** The rare materials in the treasury, for the third levels (M5-05b). */
  readonly materials: MaterialAmounts;
  /** What the gates read now: the workers and the season. */
  readonly workers: number;
  readonly season: Season | null;
  /** Both trees' branches, in the page's order. */
  readonly columns: readonly UpgradeColumn[];
}

/** Every branch of both trees with its tree, in the page's order. */
const BRANCHES = (['colony', 'ants'] as const).flatMap((tree) =>
  UPGRADE_TREES[tree].map((branch) => ({ tree, branch })),
);

const NONE: UpgradesViewModel = {
  ready: false,
  surplusSugarMg: 0,
  surplusProteinMg: 0,
  building: null,
  points: 0,
  materials: NO_MATERIALS,
  workers: 0,
  season: null,
  columns: [],
};

/**
 * The upgrades sheet (M2-08, ADR-0049; the tree M5-04, ADR-0094): the surplus („Többlet”), the
 * points and the two trees' branches, each upgrade locked, open, waiting, being made or made, with
 * its levels. Beginning a level sends `StartProject`.
 */
export class UpgradesPresenter extends Presenter<UpgradesViewModel> {
  readonly #port: SimulationPort;
  #info: UpgradesInfo | null = null;

  constructor(port: SimulationPort) {
    super(NONE);
    this.#port = port;
  }

  /** The colony begins the next level of upgrade `id`. */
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
      points: info.points,
      materials: info.materials,
      workers: info.workers,
      season: info.season,
      columns: BRANCHES.map(({ tree, branch }) => ({ tree, branch, nodes: column(info, branch) })),
    };
  }
}

/** Branch `branch`'s upgrades, each after its parent, its children in the content's order. */
function column(info: UpgradesInfo, branch: UpgradeBranch): UpgradeNode[] {
  const items = info.items.filter((item) => item.branch === branch);
  const out: UpgradeNode[] = [];
  const visit = (parent: UpgradeId | null, depth: number) => {
    for (const item of items) {
      if (item.parent !== parent) continue;
      out.push({ ...item, depth, affordable: info.points >= item.next.points });
      visit(item.id, depth + 1);
    }
  };
  visit(null, 0);
  return out;
}
