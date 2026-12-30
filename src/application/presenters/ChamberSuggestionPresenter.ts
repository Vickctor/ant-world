import type { ChambersInfo } from '../chamberInfo';
import type { DiggingInfo } from '../diggingInfo';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';
import type { NoticeQuiet } from './StampNoticePresenter';

/** The chambers the colony can run out of. */
export type SuggestedPurpose = 'brood' | 'store';

/** What ran out of room: the young's chambers, or a food's. */
export type SuggestionReason = 'brood' | 'sugar' | 'protein';

export interface ChamberSuggestion {
  readonly purpose: SuggestedPurpose;
  readonly reason: SuggestionReason;
}

export interface ChamberSuggestionViewModel {
  readonly suggestion: ChamberSuggestion | null;
}

export interface SuggestionRules {
  /** Below these shares of their room the chambers are no longer short of it. */
  readonly clearsBelow: Readonly<Record<SuggestedPurpose, number>>;
  readonly maxMarks: number;
}

/** In the order they are told: full brood chambers already slow the queen. */
const REASONS: readonly SuggestionReason[] = ['brood', 'sugar', 'protein'];

/**
 * The quiet line that suggests a new chamber (M3-02d, ADR-0059): when the young or a food run
 * out of room, until the player marks such a chamber or puts the line away. Put away, it comes
 * again only after the room had freed up. The colony never digs by itself; the player picks
 * the place. It is the player's view, worked out anew after loading.
 */
export class ChamberSuggestionPresenter extends Presenter<ChamberSuggestionViewModel> {
  readonly #port: SimulationPort;
  readonly #rules: SuggestionRules;
  readonly #quiet: NoticeQuiet;
  /** What is short of room now, and of that what the player put away. */
  readonly #short = new Set<SuggestionReason>();
  readonly #away = new Set<SuggestionReason>();
  /** The room there was at the last look: more of it means a chamber was dug. */
  readonly #room = new Map<SuggestionReason, number>();

  constructor(port: SimulationPort, rules: SuggestionRules, quiet: NoticeQuiet) {
    super({ suggestion: null });
    this.#port = port;
    this.#rules = rules;
    this.#quiet = quiet;
  }

  /** The player wants no such chamber now: for a food, neither for the other one. */
  dismiss(): void {
    const purpose = this.getSnapshot().suggestion?.purpose;
    for (const reason of this.#short) if (purposeOf(reason) === purpose) this.#away.add(reason);
    this.refresh();
  }

  protected compute(previous: ChamberSuggestionViewModel): ChamberSuggestionViewModel {
    const chambers = this.#port.query({ type: 'Chambers' });
    const digging = this.#port.query({ type: 'Digging' });
    const reason = chambers && digging ? this.#reason(chambers, digging) : null;
    if (reason === (previous.suggestion?.reason ?? null)) return previous;
    return { suggestion: reason ? { purpose: purposeOf(reason), reason } : null };
  }

  #reason(chambers: ChambersInfo, digging: DiggingInfo): SuggestionReason | null {
    for (const reason of REASONS) this.#follow(reason, chambers);
    if (this.#quiet.busy || digging.marks.length >= this.#rules.maxMarks) return null;
    for (const reason of REASONS) {
      if (!this.#short.has(reason) || this.#away.has(reason)) continue;
      if (!onItsWay(purposeOf(reason), digging)) return reason;
    }
    return null;
  }

  /**
   * Short of room from full on, until clearly below, so a store at the edge does not flicker;
   * or until a new chamber gives enough.
   */
  #follow(reason: SuggestionReason, chambers: ChambersInfo): void {
    // Plenty of sugar is no shortage of room (M8-25).
    const plenty = reason === 'sugar' && chambers.plenty;
    const full = reason === 'brood' ? chambers.crowded : chambers.full[reason] && !plenty;
    const { used, room } = roomOf(reason, chambers);
    const grown = room > (this.#room.get(reason) ?? room);
    this.#room.set(reason, room);
    if (full) {
      this.#short.add(reason);
    } else if (plenty || grown || used < room * this.#rules.clearsBelow[purposeOf(reason)]) {
      this.#short.delete(reason);
      this.#away.delete(reason);
    }
  }
}

function purposeOf(reason: SuggestionReason): SuggestedPurpose {
  return reason === 'brood' ? 'brood' : 'store';
}

/** Whether the player has marked such a chamber; the sun chamber is an upgrade, not one. */
function onItsWay(purpose: SuggestedPurpose, digging: DiggingInfo): boolean {
  return digging.marks.some((mark) => mark.purpose === purpose && mark.upgrade === null);
}

/** How many young, or mg of a food, all its chambers hold and could hold. */
function roomOf(reason: SuggestionReason, info: ChambersInfo): { used: number; room: number } {
  if (reason === 'brood') return { used: info.young, room: info.youngRoom };
  let used = 0;
  let room = 0;
  for (const { food } of info.chambers) {
    used += food?.[reason].mg ?? 0;
    room += food?.[reason].roomMg ?? 0;
  }
  return { used, room };
}
