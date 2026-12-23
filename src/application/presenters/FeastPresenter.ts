import type { FoodKind } from '@domain/world/FoodItem';
import type { FeastInfo } from '../feastInfo';
import type { SimulationPort } from '../SimulationPort';
import type { SquadsInfo } from '../squadsInfo';
import type { NoteQuiet } from './DecisionNotePresenter';
import { Presenter } from './Presenter';

export const FEAST_ANSWERS = ['haul', 'guard'] as const;
/** What the player can do about a feast: send a squad for it, post guards by it. */
export type FeastAnswer = (typeof FEAST_ANSWERS)[number];

/** A feast has fallen. */
export interface FeastCard {
  readonly kind: FoodKind;
  /** What is still to be done; empty with the journal's questions switched off. */
  readonly answers: readonly FeastAnswer[];
}

/** How a feast ended, told for a while. */
export interface FeastNews {
  readonly kind: FoodKind;
  readonly eaten: boolean;
  readonly takenMg: number;
}

export interface FeastViewModel {
  readonly card: FeastCard | null;
  readonly news: FeastNews | null;
}

export interface FeastRules {
  /** How long the news stays (real ms), and the question (garden ms). */
  readonly toldMs: number;
  readonly asksMs: number;
  /** The most squads and marked posts there can be, and a new squad's ants. */
  readonly mostSquads: number;
  readonly mostPosts: number;
  readonly squadAnts: number;
  /** A post this near guards it (mm). */
  readonly nearMm: number;
}

const NOTHING: FeastViewModel = { card: null, news: null };

/** Ants to send for a feast, and guards to add by it; 0 when it cannot be done, or is done. */
interface Means {
  readonly haul: number;
  readonly guards: number;
}

/**
 * The great feast on screen (M5-03b, ADR-0129): from its fall a card offers to send a squad for
 * it and to post guards against the spider; each answer sends its commands at once. The card
 * goes when it is dismissed, when both are done, or after a while; the news tells the end.
 */
export class FeastPresenter extends Presenter<FeastViewModel> {
  readonly #port: SimulationPort;
  readonly #rules: FeastRules;
  readonly #quiet: NoteQuiet;
  readonly #stop: () => void;
  /** The feast whose card the player put away. */
  #dismissed: number | null = null;
  #news: { readonly news: FeastNews; readonly at: number } | null = null;

  constructor(port: SimulationPort, rules: FeastRules, quiet: NoteQuiet) {
    super(NOTHING);
    this.#port = port;
    this.#rules = rules;
    this.#quiet = quiet;
    this.#stop = port.on('FeastOver', ({ kind, eaten, takenMg }) => {
      this.#news = { news: { kind, eaten, takenMg }, at: port.query({ type: 'Time' }).wallMs };
    });
  }

  dispose(): void {
    this.#stop();
  }

  answer(answer: FeastAnswer): void {
    const feast = this.#port.query({ type: 'Feast' });
    if (!feast) return;
    const { x, z, foodId } = feast;
    const { haul, guards } = this.#means(feast);
    if (answer === 'haul' && haul > 0) {
      this.#port.send({ type: 'FormSquad', x, z, count: haul, foodId, preyId: null });
    }
    if (answer === 'guard' && guards > 0) {
      const now = this.#port.query({ type: 'Directives' })?.shares.guard ?? 0;
      this.#port.send({ type: 'PlacePost', x, z });
      if (guards > now) this.#port.send({ type: 'AssignWorkers', kind: 'guard', count: guards });
    }
    this.refresh();
  }

  dismiss(): void {
    this.#dismissed = this.#port.query({ type: 'Feast' })?.foodId ?? null;
    this.refresh();
  }

  protected compute(): FeastViewModel {
    const { wallMs } = this.#port.query({ type: 'Time' });
    if (this.#news && wallMs - this.#news.at >= this.#rules.toldMs) this.#news = null;
    const news = this.#news?.news ?? null;
    const feast = this.#port.query({ type: 'Feast' });
    if (!feast || this.#quiet.busy || feast.foodId === this.#dismissed) return { card: null, news };
    if (feast.ageMs >= this.#rules.asksMs) return { card: null, news };
    const { haul, guards } = this.#means(feast);
    const answers: FeastAnswer[] = [];
    if (haul > 0) answers.push('haul');
    if (guards > 0) answers.push('guard');
    if (answers.length === 0) return { card: null, news };
    return { card: { kind: feast.kind, answers: this.#quiet.notesOn ? answers : [] }, news };
  }

  /** `guards`: all of the colony's then, as the crew counts them. */
  #means(feast: FeastInfo): Means {
    const info = this.#port.query({ type: 'Squads' });
    if (!info) return { haul: 0, guards: 0 };
    const { mostSquads, squadAnts } = this.#rules;
    const sent = info.squads.some(({ x, z }) => x === feast.x && z === feast.z);
    const haul = sent || info.squads.length >= mostSquads ? 0 : Math.min(info.free, squadAnts);
    return { haul, guards: this.#guards(feast, info) };
  }

  /** Enough for every marked post to be strong, the new one too, as far as free ants go. */
  #guards({ x, z }: FeastInfo, { posts, strongAt }: SquadsInfo): number {
    const crew = this.#port.query({ type: 'Directives' });
    const marked = posts.filter(({ slot }) => slot > 0);
    const near = marked.some((p) => Math.hypot(p.x - x, p.z - z) <= this.#rules.nearMm);
    if (!crew || near || marked.length >= this.#rules.mostPosts) return 0;
    const { guard, reserve } = crew.shares;
    const free = Math.max(0, reserve - crew.inSquads);
    return Math.max(guard, Math.min(guard + free, strongAt * (marked.length + 1)));
  }
}
