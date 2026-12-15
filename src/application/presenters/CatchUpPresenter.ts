import type { CatchUpRun } from '../catchup/CatchUpRun';
import { Presenter } from './Presenter';

/** A catch-up that runs long enough to show (M2-05); `showing` false otherwise. */
export interface CatchUpViewModel {
  readonly showing: boolean;
  /** `replay`: a short absence played again; `away`: a long one in long steps. */
  readonly mode: 'replay' | 'away';
  /** How far it is, in whole percent. */
  readonly percent: number;
  /** The absence, and the part of it the colony rested beyond the mode's cap (ms). */
  readonly spanMs: number;
  readonly restedMs: number;
}

const HIDDEN: CatchUpViewModel = {
  showing: false,
  mode: 'away',
  percent: 0,
  spanMs: 0,
  restedMs: 0,
};

/** The progress of catching an absence up (M2-05, ADR-0037), for the notice over the game. */
export class CatchUpPresenter extends Presenter<CatchUpViewModel> {
  readonly #source: { readonly showing: CatchUpRun | null };

  constructor(source: { readonly showing: CatchUpRun | null }) {
    super(HIDDEN);
    this.#source = source;
  }

  protected compute(): CatchUpViewModel {
    const run = this.#source.showing;
    if (!run) return HIDDEN;
    const { plan } = run;
    return {
      showing: true,
      mode: plan.mode,
      percent: Math.floor(run.progress * 100),
      spanMs: plan.toWall - plan.fromWall,
      restedMs: plan.liveFrom - plan.fromWall,
    };
  }
}
