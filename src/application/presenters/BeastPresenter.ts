import type { AmbushKind } from '@domain/ambush/Ambush';
import type { AmbushInfo, LadybirdInfo } from '../beastInfo';
import type { SimulationPort } from '../SimulationPort';
import type { NoteQuiet } from './DecisionNotePresenter';
import { Presenter } from './Presenter';
import { Told } from './Told';

/** One that lies in wait, which nothing leads the ants round yet. */
export interface AmbushCard {
  readonly id: number;
  readonly kind: AmbushKind;
  readonly caught: number;
  /** Whether the player can still mark the place to be avoided. */
  readonly canAvoid: boolean;
}

/** A ladybird on the tended aphids. */
export interface LadybirdCard {
  readonly eaten: number;
  /** Whether a squad can be sent there. */
  readonly canSend: boolean;
}

/** How it ended, told for a while. */
export type BeastNews =
  | {
      readonly of: 'ambush';
      readonly kind: AmbushKind;
      readonly caught: number;
      /** Whether those caught died; where nobody dies they got away with a fright. */
      readonly killed: boolean;
    }
  | { readonly of: 'ladybird'; readonly eaten: number; readonly driven: boolean };

export interface BeastViewModel {
  readonly ambush: AmbushCard | null;
  readonly ladybird: LadybirdCard | null;
  readonly news: BeastNews | null;
}

export interface BeastRules {
  /** How long the news stays (real ms). */
  readonly toldMs: number;
  readonly markMm: number;
  readonly mostMarks: number;
  readonly mostSquads: number;
  /** A new squad's ants, and the fewest that drive a ladybird off. */
  readonly squadAnts: number;
  readonly fewest: number;
  /** A squad or a post this near the plant is at it (mm). */
  readonly nearMm: number;
}

const NOTHING: BeastViewModel = { ambush: null, ladybird: null, news: null };

/**
 * The forest's beasts on screen (MV-04, ADR-0175): the card of one that lies in wait offers the
 * way round it, the ladybird's a squad to drive it off; each goes once it is answered or put
 * away. Then how it ended is told for a while.
 */
export class BeastPresenter extends Presenter<BeastViewModel> {
  readonly #port: SimulationPort;
  readonly #rules: BeastRules;
  readonly #quiet: NoteQuiet;
  readonly #news: Told<BeastNews>;
  /** Those whose card the player put away. */
  readonly #dismissed = new Set<number>();
  #dismissedLadybird = 0;

  constructor(port: SimulationPort, rules: BeastRules, quiet: NoteQuiet) {
    super(NOTHING);
    this.#port = port;
    this.#rules = rules;
    this.#quiet = quiet;
    this.#news = new Told(port, rules.toldMs);
    this.listen(
      port.on('AmbushGone', ({ id, kind, caught, known, killed }) => {
        this.#dismissed.delete(id);
        if (known) this.#news.tell({ of: 'ambush', kind, caught, killed });
      }),
      port.on('LadybirdLeft', ({ eaten, driven }) => {
        this.#news.tell({ of: 'ladybird', eaten, driven });
      }),
    );
  }

  /** The ants go round the one on the card from now on. */
  avoid(): void {
    const ambush = this.#shown();
    if (!ambush || !this.#canMark()) return;
    const { x, z } = ambush;
    this.#port.send({
      ...{ type: 'MarkSurface', kind: 'avoid', x, z },
      radiusMm: this.#rules.markMm,
    });
    this.refresh();
  }

  /** A squad of free ants goes to the ladybird's plant. */
  sendSquad(): void {
    const ladybird = this.#ladybird();
    if (!ladybird || !this.#canSend()) return;
    const { x, z } = ladybird;
    const free = this.#port.query({ type: 'Squads' })?.free ?? 0;
    const count = Math.min(free, this.#rules.squadAnts);
    this.#port.send({ type: 'FormSquad', x, z, count, foodId: null, preyId: null });
    this.refresh();
  }

  dismissAmbush(): void {
    const ambush = this.#shown();
    if (ambush) this.#dismissed.add(ambush.id);
    this.refresh();
  }

  dismissLadybird(): void {
    this.#dismissedLadybird = this.#ladybird()?.id ?? 0;
    this.refresh();
  }

  protected compute(): BeastViewModel {
    const news = this.#news.current;
    if (this.#quiet.busy) return { ...NOTHING, news };
    const { notesOn } = this.#quiet;
    const ambush = this.#shown();
    const ladybird = this.#ladybird();
    return {
      ambush: ambush && {
        ...{ id: ambush.id, kind: ambush.kind, caught: ambush.caught },
        canAvoid: notesOn && this.#canMark(),
      },
      ladybird: ladybird && { eaten: ladybird.eaten, canSend: notesOn && this.#canSend() },
      news,
    };
  }

  /** The first known one the ants may still walk into. */
  #shown(): AmbushInfo | null {
    const ambushes = this.#port.query({ type: 'Beasts' })?.ambushes ?? [];
    return (
      ambushes.find(({ id, known, avoided }) => known && !avoided && !this.#dismissed.has(id)) ??
      null
    );
  }

  /** The ladybird nobody has been sent after yet. */
  #ladybird(): LadybirdInfo | null {
    const ladybird = this.#port.query({ type: 'Beasts' })?.ladybird;
    if (!ladybird || ladybird.id === this.#dismissedLadybird) return null;
    const { x, z } = ladybird;
    const squads = this.#port.query({ type: 'Squads' });
    const near = (at: { readonly x: number; readonly z: number }) =>
      Math.hypot(at.x - x, at.z - z) <= this.#rules.nearMm;
    return squads?.squads.some(near) || squads?.posts.some(near) ? null : ladybird;
  }

  #canMark(): boolean {
    const { mostMarks } = this.#rules;
    return (this.#port.query({ type: 'Marks' })?.marks.length ?? mostMarks) < mostMarks;
  }

  #canSend(): boolean {
    const { mostSquads, fewest } = this.#rules;
    const squads = this.#port.query({ type: 'Squads' });
    return squads !== null && squads.squads.length < mostSquads && squads.free >= fewest;
  }
}
