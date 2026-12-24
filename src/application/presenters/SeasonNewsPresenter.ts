import type { SpellKind } from '@domain/story/WinterSpell';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';
import { Told } from './Told';

/** What the season did to the colony and the garden (M4-02b). */
export type SeasonNewsKind =
  | 'winterBegan'
  | 'winterEnded'
  | 'aphidEggs'
  | 'aphidEggsStored'
  | 'aphidsHatched'
  | 'mould'
  | SpellKind;

export interface SeasonNews {
  readonly kind: SeasonNewsKind;
  /** Its own key: a new line fades in anew. */
  readonly key: number;
}

export interface SeasonNewsViewModel {
  readonly news: SeasonNews | null;
  /** How long a line stays (real ms), for its fading. */
  readonly showMs: number;
}

/**
 * The season's quiet news under the colony's card (M4-02b, ADR-0081): the colony began or
 * ended its winter, a plant's aphids left their eggs, or the eggs hatched. One line at a time,
 * each kind once until another came, fading after `showMs` of real time. Told in live play;
 * what happened while the player was away is in the summary and the chronicle.
 */
export class SeasonNewsPresenter extends Presenter<SeasonNewsViewModel> {
  readonly #showMs: number;
  readonly #open: Told<SeasonNews>;
  #nextKey = 1;

  constructor(port: SimulationPort, showMs: number) {
    super({ news: null, showMs });
    this.#showMs = showMs;
    this.#open = new Told(port, showMs);
    this.listen(
      port.on('WinterBegan', ({ moved }) => {
        if (!moved) this.#tell('winterBegan');
      }),
      port.on('WinterEnded', () => this.#tell('winterEnded')),
      port.on('AphidEggsLaid', () => this.#tell('aphidEggs')),
      port.on('AphidsHatched', () => this.#tell('aphidsHatched')),
      port.on('AphidEggsStored', () => this.#tell('aphidEggsStored')),
      port.on('MouldAppeared', () => this.#tell('mould')),
      port.on('WinterSpellBegan', ({ kind }) => this.#tell(kind)),
    );
  }

  /** Puts the line away. */
  dismiss(): void {
    this.#open.clear();
    this.refresh();
  }

  protected compute(): SeasonNewsViewModel {
    return { news: this.#open.current, showMs: this.#showMs };
  }

  /** A kind already showing stays as it is: several plants' eggs are one piece of news. */
  #tell(kind: SeasonNewsKind): void {
    if (this.#open.current?.kind === kind) return;
    this.#open.tell({ kind, key: this.#nextKey++ });
  }
}
