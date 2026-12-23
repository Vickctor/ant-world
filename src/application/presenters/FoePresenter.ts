import type { Unsubscribe } from '@domain/core/EventBus';
import type { FoeRank, HuntOdds } from '@domain/hunt/HuntBalance';
import type { PreyKind } from '@domain/prey/PreyBalance';
import type { FoeController } from '../controllers/FoeController';
import type { PreyController } from '../controllers/PreyController';
import type { SquadController } from '../controllers/SquadController';
import { fightStrength, type OddsOf } from '../huntInfo';
import type { SimulationPort } from '../SimulationPort';
import type { SquadInfo } from '../squadsInfo';
import { Presenter } from './Presenter';

/** What the selected squad can expect of an insect. */
export interface FoeOdds {
  readonly kind: PreyKind;
  readonly odds: HuntOdds;
  readonly slot: number;
  readonly ants: number;
  /** How many ants would have a good chance; null when the squad has as many. */
  readonly advised: number | null;
  /** It hunts this insect already: a click changes nothing. */
  readonly hunting: boolean;
}

export interface FoeViewModel {
  /** The toughness of the insect clicked, or of the one the selected squad hunts. */
  readonly rank: FoeRank | null;
  /** The selected squad's chances against the insect under the pointer. */
  readonly odds: FoeOdds | null;
  /** That insect is the marked one: the two marks are one. */
  readonly together: boolean;
}

export interface FoeRules {
  readonly oddsOf: OddsOf;
  readonly rankOf: (kind: PreyKind) => FoeRank;
  readonly antsForGoodOdds: (kind: PreyKind) => number;
}

const NOTHING: FoeViewModel = { rank: null, odds: null, together: false };

/** The insects as opponents: how tough the one clicked is, and the squad's chances (ADR-0072). */
export class FoePresenter extends Presenter<FoeViewModel> {
  readonly #port: SimulationPort;
  readonly #foes: FoeController;
  readonly #picked: PreyController;
  readonly #squads: SquadController;
  readonly #rules: FoeRules;
  readonly #stops: readonly Unsubscribe[];

  constructor(
    port: SimulationPort,
    foes: FoeController,
    picked: PreyController,
    squads: SquadController,
    rules: FoeRules,
  ) {
    super(NOTHING);
    this.#port = port;
    this.#foes = foes;
    this.#picked = picked;
    this.#squads = squads;
    this.#rules = rules;
    const refresh = () => this.refresh();
    this.#stops = [foes.onChange(refresh), picked.onChange(refresh), squads.onChange(refresh)];
  }

  dispose(): void {
    for (const stop of this.#stops) stop();
  }

  protected compute(previous: FoeViewModel): FoeViewModel {
    const { under, marked, pointed } = this.#foes;
    const slot = this.#squads.selected;
    const squad = slot === null ? undefined : this.#squads.squads.find((s) => s.slot === slot);
    const clicked = squad?.preyId ?? this.#squads.draft?.preyId ?? this.#picked.opened;
    const markedKind = this.#kindOf(clicked);
    const underKind = squad ? this.#kindOf(under) : null;
    marked.id = markedKind && clicked;
    const together = underKind !== null && under === marked.id;
    pointed.id = underKind && !together ? under : null;
    return {
      rank: markedKind && this.#rules.rankOf(markedKind),
      odds:
        squad && underKind
          ? this.#odds(underKind, squad, squad.preyId === under, previous.odds)
          : null,
      together,
    };
  }

  #kindOf(id: number | null): PreyKind | null {
    return id === null ? null : (this.#port.query({ type: 'Prey', id })?.kind ?? null);
  }

  /** The same object while nothing in it changes, so the mark does not re-render. */
  #odds(kind: PreyKind, squad: SquadInfo, hunting: boolean, old: FoeOdds | null): FoeOdds {
    const { slot } = squad;
    const ants = squad.members.length;
    const same = old?.kind === kind && old.slot === slot && old.ants === ants;
    const odds = this.#rules.oddsOf(kind, fightStrength(ants, squad.soldiers, this.#squads.might));
    if (same && old.odds === odds && old.hunting === hunting) return old;
    const weak = odds === 'few' || odds === 'risky';
    const advised = weak ? this.#rules.antsForGoodOdds(kind) : null;
    return { kind, odds, slot, ants, advised, hunting };
  }
}
