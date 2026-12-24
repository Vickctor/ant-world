import type { AntWork } from '@domain/agents/AntActivity';
import { NEED_KINDS } from '@domain/colony/NeedsEvaluator';
import type { RuleCondition, RuleData } from '@domain/colonyRules/ColonyRules';
import { helpOf } from '@domain/labor/helpOf';
import type { Shelter, SkyCause } from '@domain/labor/Shelter';
import { DirectiveLens, type OrderCause } from '@domain/notes/DirectiveLens';
import type { ShiftRules } from '@domain/notes/NoteOption';
import type { SimState } from '@domain/sim/SimState';

/** Why a work has the ants it has (M10-12): a code and what it names; the text is the UI's. */
export type WorkReason =
  | { readonly code: 'rule'; readonly when: RuleCondition; readonly count: number }
  | { readonly code: 'note' | 'help' | 'sugarLow' | 'proteinLow' | 'dirty' | 'split' };

export interface ReasonsInfo {
  /** What keeps everyone in now, if anything does. */
  readonly stayIn: OrderCause | SkyCause | null;
  readonly works: Readonly<Record<AntWork, WorkReason>>;
}

const SPLIT: WorkReason = { code: 'split' };
const NOTE: WorkReason = { code: 'note' };
const HELP: WorkReason = { code: 'help' };

/** The reasons read from the same state the work's decisions are made of. */
export class ReasonAnswers {
  readonly #state: SimState;
  readonly #shelter: Shelter;
  readonly #lens: DirectiveLens;
  readonly #effects: ShiftRules['effects'];

  constructor(state: SimState, shelter: Shelter, shift: ShiftRules) {
    this.#state = state;
    this.#shelter = shelter;
    this.#lens = new DirectiveLens(shift);
    this.#effects = shift.effects;
  }

  info(): ReasonsInfo {
    const state = this.#state;
    return {
      stayIn: this.#shelter.cause(state, (now) => this.#lens.stayInCause(now)),
      works: {
        forage: this.#work('forage'),
        tend: this.#work('tend'),
        clean: this.#work('clean'),
        nurse: this.#work('nurse'),
        dig: SPLIT,
        scout: SPLIT,
        guard: SPLIT,
        squad: SPLIT,
      },
    };
  }

  /** A rule's ants first, then a note's shift, the urgent help, and what runs short. */
  #work(work: 'forage' | 'tend' | 'clean' | 'nurse'): WorkReason {
    const state = this.#state;
    const rule = state.temporary?.rules.list.find((one) => one.active && one.act === work);
    if (rule) return ruleReason(rule);
    const shift = this.#lens.active(state);
    if (shift && this.#effects[shift.option].raise === work) return NOTE;
    if (helpOf(state.chronicle.gauges) === work) return HELP;
    return this.#short(work);
  }

  #short(work: 'forage' | 'tend' | 'clean' | 'nurse'): WorkReason {
    if (work === 'forage') {
      if (this.#troubled('protein')) return { code: 'proteinLow' };
      if (this.#troubled('sugar')) return { code: 'sugarLow' };
    }
    return work === 'clean' && this.#troubled('cleanliness') ? { code: 'dirty' } : SPLIT;
  }

  #troubled(need: (typeof NEED_KINDS)[number]): boolean {
    const gauges = this.#state.chronicle.gauges;
    if (!gauges.seen) return false;
    const level = gauges.level(NEED_KINDS.indexOf(need));
    return level === 'trouble' || level === 'urgent';
  }
}

function ruleReason({ when, count }: RuleData): WorkReason {
  return { code: 'rule', when, count };
}
