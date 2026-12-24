import {
  type AnswerId,
  type Move,
  type ReturnRules,
  type Situation,
  type SituationId,
  situationsAfter,
} from '../returns/situations';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

export interface ReturnViewModel {
  /** What still waits for a decision, the most pressing first. */
  readonly waiting: readonly Situation[];
}

const NOTHING: ReturnViewModel = { waiting: [] };

/**
 * What waits for the player after an absence (MJ-03, ADR-0145): once it is caught up, the
 * situations it left, each until it is decided. An answer sends the player's usual orders. The
 * list is the view's, not the model's: a reload forgets what was not decided.
 */
export class ReturnPresenter extends Presenter<ReturnViewModel> {
  readonly #port: SimulationPort;
  readonly #rules: ReturnRules;
  readonly #catchUp: { readonly busy: boolean };
  /** When the absence last looked at ended (wall ms). */
  #looked: number | null = null;
  #waiting: readonly Situation[] = [];

  constructor(
    port: SimulationPort,
    rules: ReturnRules,
    /** Whether an absence is being caught up. */
    catchUp: { readonly busy: boolean },
  ) {
    super(NOTHING);
    this.#port = port;
    this.#rules = rules;
    this.#catchUp = catchUp;
  }

  /** The player decided on `situation`: the answer's orders go out. */
  answer(situation: SituationId, answer: AnswerId): void {
    const chosen = this.#waiting
      .find(({ id }) => id === situation)
      ?.answers.find(({ id }) => id === answer);
    if (!chosen) return;
    for (const command of chosen.commands) this.#port.send(command);
    this.#move(chosen.moves);
    this.#waiting = this.#waiting.filter(({ id }) => id !== situation);
    this.refresh();
  }

  /** The split may have changed since the situation was read: the ants move from what it is now. */
  #move(moves: readonly Move[]): void {
    const shares = this.#port.query({ type: 'Directives' })?.shares;
    if (!shares) return;
    for (const { kind, by } of moves) {
      this.#port.send({ type: 'AssignWorkers', kind, count: Math.max(0, shares[kind] + by) });
    }
  }

  protected compute(previous: ReturnViewModel): ReturnViewModel {
    this.#look();
    return this.#waiting === previous.waiting ? previous : { waiting: this.#waiting };
  }

  /** Reads the situations once for every new absence, when it has been caught up. */
  #look(): void {
    const record = this.#port.query({ type: 'Absence' });
    if (!record || record.seen || record.toWall === this.#looked || this.#catchUp.busy) return;
    this.#looked = record.toWall;
    this.#waiting = situationsAfter(this.#port, record, this.#rules);
  }
}
