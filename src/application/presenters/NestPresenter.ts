import type { ChamberController } from '../controllers/ChamberController';
import type { SimulationPort } from '../SimulationPort';
import {
  type NestAdvice,
  type NestGauge,
  type NestGroup,
  type NestMark,
  nestAdvice,
  nestGauges,
  nestGroups,
  nestMarks,
} from './nestOverview';
import { Presenter } from './Presenter';

export interface NestViewModel {
  /** Whether there is a nest to show. */
  readonly available: boolean;
  /** How many chambers the nest has. */
  readonly count: number;
  /** The whole nest's room. */
  readonly gauges: readonly NestGauge[];
  readonly groups: readonly NestGroup[];
  readonly marks: readonly NestMark[];
  /** What to dig for next; null while there is room for everything. */
  readonly advice: NestAdvice | null;
  /** There is plenty of sugar, and what it does is worth telling (M8-25). */
  readonly plenty: boolean;
  /** The chamber whose card is open. */
  readonly opened: number | null;
  /** Every chamber has its sign, not only the open one. */
  readonly allSigns: boolean;
  /** Changes with the soil dug: the tunnels are drawn anew. */
  readonly dugVersion: number;
}

const NONE: NestViewModel = {
  ...{ available: false, count: 0, gauges: [], groups: [], marks: [] },
  ...{ advice: null, opened: null, allSigns: false, plenty: false, dugVersion: -1 },
};

/**
 * The nest at a glance (M8-22, ADR-0168): how much of its room the ants, the young and the
 * stores take up, which chambers there are, and what to dig for next.
 */
export class NestPresenter extends Presenter<NestViewModel> {
  readonly #port: SimulationPort;
  readonly #controller: ChamberController;

  constructor(port: SimulationPort, controller: ChamberController) {
    super(NONE);
    this.#port = port;
    this.#controller = controller;
    this.listen(controller.onChange(() => this.refresh()));
  }

  protected compute(): NestViewModel {
    const info = this.#port.query({ type: 'Chambers' });
    if (!info || info.chambers.length === 0) return NONE;
    const digging = this.#port.query({ type: 'Digging' });
    const gauges = nestGauges(info, this.#port.query({ type: 'Brood' }));
    const marks = nestMarks(digging?.marks ?? []);
    return {
      available: true,
      count: info.chambers.length,
      gauges,
      groups: nestGroups(info, gauges),
      marks,
      advice: nestAdvice(gauges, marks),
      plenty: info.plenty,
      opened: this.#controller.opened,
      allSigns: this.#controller.allSigns,
      dugVersion: digging?.version ?? 0,
    };
  }
}
