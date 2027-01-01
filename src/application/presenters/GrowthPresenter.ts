import type { ChamberPurpose } from '@domain/world/Zone';
import type { GrowthInfo } from '../growthInfo';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

/** One need on the card: what, how much there is, and whether that is enough. */
export interface GrowthRow {
  readonly id: ChamberPurpose | 'guards' | 'grounds';
  readonly count: number;
  readonly have: number;
  readonly met: boolean;
}

export interface GrowthViewModel {
  /** The colony is big enough to be told of its next level. */
  readonly shown: boolean;
  /** The level to reach, of how many. */
  readonly level: number;
  readonly levels: number;
  readonly ants: number;
  readonly rows: readonly GrowthRow[];
  readonly points: number;
  readonly havePoints: number;
  /** The queen lays less for want of it now. */
  readonly held: boolean;
  /** Everything is there: the level can be reached. */
  readonly ready: boolean;
}

const NOTHING: GrowthViewModel = {
  ...{ shown: false, level: 0, levels: 0, ants: 0, rows: [] },
  ...{ points: 0, havePoints: 0, held: false, ready: false },
};

/** The colony's next growth level on screen (MJ-02, ADR-0144): its needs, price, and reaching it. */
export class GrowthPresenter extends Presenter<GrowthViewModel> {
  readonly #port: SimulationPort;

  constructor(port: SimulationPort) {
    super(NOTHING);
    this.#port = port;
  }

  /** The colony grows up to the next level. */
  rise(): void {
    this.#port.send({ type: 'GrowUp' });
  }

  protected compute(): GrowthViewModel {
    const info = this.#port.query({ type: 'Growth' });
    if (!info?.told) return NOTHING;
    const rows = rowsOf(info);
    const { points, havePoints } = info;
    return {
      ...{ shown: true, level: info.level + 1, levels: info.levels, ants: info.ants },
      ...{ rows, points, havePoints, held: info.held > 0 },
      ready: havePoints >= points && rows.every((row) => row.met),
    };
  }
}

function rowsOf({ needs }: GrowthInfo): GrowthRow[] {
  return needs.map(({ need, have }) => ({
    id: need.kind === 'chamber' ? need.purpose : need.kind,
    count: need.count,
    have,
    met: have >= need.count,
  }));
}
