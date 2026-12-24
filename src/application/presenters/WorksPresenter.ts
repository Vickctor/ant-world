import type { RejectionCode } from '@domain/sim/Command';
import type { WorksController } from '../controllers/WorksController';
import type { SimulationPort } from '../SimulationPort';
import type { DepotInfo } from '../worksInfo';
import { digMarkRow } from './DigPresenter';
import { Presenter } from './Presenter';
import { Told } from './Told';

/** A work of soil: marked and waiting for soil or builders, being built, whole. */
export type WorkState = 'waiting' | 'building' | 'done';

export interface DepotCard {
  readonly slot: number;
  readonly state: WorkState;
  readonly percent: number;
  /** The food in it (mg, a tenth), and what it holds. */
  readonly storedMg: number;
  readonly capacityMg: number;
  readonly spoiled: boolean;
  readonly guarded: boolean;
}

export interface WorksNews {
  readonly kind: 'rampart' | 'depot' | 'robbed' | 'secondEntrance';
  readonly slot: number;
  /** What the robbers took (mg, a tenth). */
  readonly mg: number;
}

export interface WorksViewModel {
  /** False without a colony. */
  readonly available: boolean;
  /** Null: not asked for yet. */
  readonly rampart: { readonly state: WorkState; readonly percent: number } | null;
  readonly depots: readonly DepotCard[];
  /** The second way out (M8-04): marked and waiting its turn, dug, open; null: none. */
  readonly secondEntrance: { readonly state: WorkState; readonly percent: number } | null;
  /** As many depots as there can be. */
  readonly full: boolean;
  /** The depot tool is armed. */
  readonly armed: boolean;
  readonly news: WorksNews | null;
  readonly rejection: RejectionCode | null;
}

const NOTHING: WorksViewModel = {
  available: false,
  rampart: null,
  depots: [],
  secondEntrance: null,
  full: false,
  armed: false,
  news: null,
  rejection: null,
};

/** The rampart and the depots (M8-03, ADR-0147): how they stand, the depot tool, the news. */
export class WorksPresenter extends Presenter<WorksViewModel> {
  readonly #port: SimulationPort;
  readonly #controller: WorksController;
  readonly #mostDepots: number;
  readonly #news: Told<WorksNews>;
  readonly #rejected: Told<RejectionCode>;

  constructor(
    port: SimulationPort,
    controller: WorksController,
    rules: { readonly mostDepots: number; readonly toldMs: number },
  ) {
    super(NOTHING);
    this.#port = port;
    this.#controller = controller;
    this.#mostDepots = rules.mostDepots;
    this.#news = new Told(port, rules.toldMs);
    this.#rejected = new Told(port, rules.toldMs);
    const tell = (news: WorksNews) => this.#news.tell(news);
    this.listen(
      port.on('RampartBuilt', () => tell({ kind: 'rampart', slot: 0, mg: 0 })),
      port.on('DepotBuilt', ({ slot }) => tell({ kind: 'depot', slot, mg: 0 })),
      port.on('EntranceDug', () => tell({ kind: 'secondEntrance', slot: 0, mg: 0 })),
      port.on('DepotRobbed', ({ slot, mg }) => tell({ kind: 'robbed', slot, mg: tenth(mg) })),
      port.on('CommandRejected', ({ command, reason }) => {
        if (command === 'PlaceDepot') this.#rejected.tell(reason);
      }),
      controller.onChange(() => {
        if (controller.armed) this.#rejected.clear();
        this.refresh();
      }),
    );
  }

  protected compute(): WorksViewModel {
    const info = this.#port.query({ type: 'Works' });
    if (!info) return NOTHING;
    const { rampart, depots, building } = info;
    return {
      available: true,
      rampart: rampart === null ? null : progress(rampart, building),
      depots: depots.map((depot) => cardOf(depot, building)),
      secondEntrance: info.secondEntrance ? { state: 'done', percent: 100 } : this.#shaft(),
      full: depots.length >= this.#mostDepots,
      armed: this.#controller.armed,
      news: this.#news.current,
      rejection: this.#rejected.current,
    };
  }

  /** How the marked way out's digging stands; null with none marked. */
  #shaft(): WorksViewModel['secondEntrance'] {
    const marks = this.#port.query({ type: 'Digging' })?.marks ?? [];
    const k = marks.findIndex(({ entrance }) => entrance);
    const mark = marks[k];
    if (!mark) return null;
    return { state: k === 0 ? 'building' : 'waiting', percent: digMarkRow(mark, k).percentDug };
  }
}

const tenth = (mg: number) => Math.round(mg * 10) / 10;

function progress(built: number, building: boolean) {
  const state: WorkState = built >= 1 ? 'done' : building ? 'building' : 'waiting';
  return { state, percent: Math.floor(built * 100) };
}

function cardOf(depot: DepotInfo, building: boolean): DepotCard {
  const { slot, built, storedMg, capacityMg, spoiled, guarded } = depot;
  const stored = tenth(storedMg);
  return { slot, ...progress(built, building), storedMg: stored, capacityMg, spoiled, guarded };
}
