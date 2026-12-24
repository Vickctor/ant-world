import type { YearInfo } from '../queries/yearAnswers';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

/** The year's page and the season's closing card (M10-10); null before the first season. */
export interface YearViewModel {
  readonly year: YearInfo | null;
}

const NONE: YearViewModel = { year: null };

export class YearPresenter extends Presenter<YearViewModel> {
  readonly #port: SimulationPort;
  #key = '';

  constructor(port: SimulationPort) {
    super(NONE);
    this.#port = port;
  }

  /** The player read the latest season's card. */
  see(): void {
    if ((this.getSnapshot().year?.unseen ?? 0) > 0) this.#port.send({ type: 'SeeYear' });
  }

  protected compute(previous: YearViewModel): YearViewModel {
    const year = this.#port.query({ type: 'Year' });
    if (!year) return NONE;
    let key = `${year.year}|${year.season}|${year.records.length}|${year.unseen}`;
    for (const goal of year.goals) key += `|${goal.met}:${goal.progress?.count}`;
    if (key === this.#key) return previous;
    this.#key = key;
    return { year };
  }
}
