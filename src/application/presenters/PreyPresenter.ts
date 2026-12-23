import { MS_PER_HOUR } from '@domain/core/units';
import type { FoeRank, HuntOdds } from '@domain/hunt/HuntBalance';
import type { PreyKind } from '@domain/prey/PreyBalance';
import type { PreyController } from '../controllers/PreyController';
import { fightStrength, type OddsOf } from '../huntInfo';
import type { PreyDoing, PreyInfo } from '../preyInfo';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

/** The picked insect's card, in the whole numbers it shows. */
export interface PreyCardModel {
  readonly id: number;
  readonly kind: PreyKind;
  /** How tough an opponent it is. */
  readonly rank: FoeRank;
  readonly doing: PreyDoing;
  /** Garden hours until it leaves, rounded up; 0: within half an hour. */
  readonly leavesInHours: number;
}

/** One of the player's squads, as it could be sent against the insect. */
export interface Attacker {
  readonly slot: number;
  readonly ants: number;
  readonly odds: HuntOdds;
  /** It hunts this insect already. */
  readonly hunting: boolean;
}

export interface PreyViewModel {
  readonly card: PreyCardModel | null;
  /** The player's squads; the same array while nothing in it changes. */
  readonly attackers: readonly Attacker[];
}

const NO_ATTACKERS: readonly Attacker[] = [];
const NONE: PreyViewModel = { card: null, attackers: NO_ATTACKERS };
export interface PreyCardRules {
  readonly rankOf: (kind: PreyKind) => FoeRank;
  readonly oddsOf: OddsOf;
}

const SOON_MS = MS_PER_HOUR / 2;

/** The card of the insect the player clicked in the garden (MS-08, ADR-0065). */
export class PreyPresenter extends Presenter<PreyViewModel> {
  readonly #port: SimulationPort;
  readonly #controller: PreyController;
  readonly #rules: PreyCardRules;
  readonly #stop: () => void;

  constructor(port: SimulationPort, controller: PreyController, rules: PreyCardRules) {
    super(NONE);
    this.#port = port;
    this.#controller = controller;
    this.#rules = rules;
    this.#stop = controller.onChange(() => this.refresh());
  }

  dispose(): void {
    this.#stop();
  }

  protected compute(previous: PreyViewModel): PreyViewModel {
    const id = this.#controller.opened;
    const prey = id === null ? null : this.#port.query({ type: 'Prey', id });
    if (!prey) return NONE;
    const { kind, doing, leftMs } = prey;
    const leavesInHours = leftMs <= SOON_MS ? 0 : Math.ceil(leftMs / MS_PER_HOUR);
    const old = previous.card;
    const same = old?.id === id && old.doing === doing && old.leavesInHours === leavesInHours;
    const rank = this.#rules.rankOf(kind);
    return {
      card: same ? old : { id: prey.id, kind, rank, doing, leavesInHours },
      attackers: this.#attackers(prey, previous.attackers),
    };
  }

  #attackers({ id, kind }: PreyInfo, previous: readonly Attacker[]): readonly Attacker[] {
    const info = this.#port.query({ type: 'Squads' });
    const next = (info?.squads ?? []).map(({ slot, members, soldiers, preyId }): Attacker => {
      const ants = members.length;
      const odds = this.#rules.oddsOf(kind, fightStrength(ants, soldiers, info?.might));
      return { slot, ants, odds, hunting: preyId === id };
    });
    const unchanged =
      next.length === previous.length && next.every((one, k) => sameAttacker(one, previous[k]));
    return unchanged ? previous : next;
  }
}

function sameAttacker(a: Attacker, b: Attacker | undefined): boolean {
  return a.slot === b?.slot && a.ants === b.ants && a.odds === b.odds && a.hunting === b.hunting;
}
