import { COLONY_RULES } from '@content/balance/colonyRules';
import { isRationLevel, RATION_LEVELS, type RationLevel } from '@domain/colony/Rationing';
import {
  type ColonyRule,
  RULE_ACTIONS,
  RULE_CONDITIONS,
  RULE_WORKS,
} from '@domain/colonyRules/ColonyRules';
import type { Unsubscribe } from '@domain/core/EventBus';
import type { ShareKind } from '@domain/labor/WorkKind';
import type { ShareTable } from '@domain/labor/WorkShares';
import type { MarkKind } from '@domain/world/MarkRegistry';
import type { SimulationPort } from '../SimulationPort';

export interface RuleOptions {
  readonly conditions: readonly ColonyRule['when'][];
  readonly actions: readonly ColonyRule['act'][];
  /** The actions that send a number of ants. */
  readonly works: readonly ColonyRule['act'][];
  readonly counts: readonly number[];
  readonly fresh: ColonyRule;
}

const RULE_OPTIONS: RuleOptions = {
  conditions: RULE_CONDITIONS,
  actions: RULE_ACTIONS,
  works: RULE_WORKS,
  counts: COLONY_RULES.counts,
  fresh: { when: 'proteinLow', act: 'forage', count: COLONY_RULES.counts[1], on: true },
};

/**
 * The player's directives to the colony (M1-08, ADR-0026): the split of the outside work, and
 * the marks on the garden. The split and the marks are model state, changed by commands; the
 * armed mark tool (the next click on the garden places a mark) is the player's view, not
 * saved.
 */
export class ColonyController {
  readonly #port: SimulationPort;
  readonly #radiusMm: number;
  readonly #listeners = new Set<() => void>();
  #tool: MarkKind | null = null;

  /** `radiusMm`: the size of a mark placed with the tool. */
  constructor(port: SimulationPort, radiusMm: number) {
    this.#port = port;
    this.#radiusMm = radiusMm;
  }

  /** The armed mark tool, or null. */
  get tool(): MarkKind | null {
    return this.#tool;
  }

  /** Arms the mark tool (null disarms it). */
  arm(kind: MarkKind | null): void {
    if (this.#tool === kind) return;
    this.#tool = kind;
    this.#changed();
  }

  /**
   * Assigns `count` workers to `kind`, from the free ones of `current` or back to them (MS-01b):
   * no other work changes, and no more are taken than there are free. Returns the split it
   * asked for (it holds from the next tick); `current` itself when nothing changes.
   */
  assign(current: ShareTable, kind: ShareKind, count: number, inSquads = 0): ShareTable {
    const now = current[kind];
    const free = Math.max(0, current.reserve - inSquads);
    const next = Math.max(0, Math.min(now + free, Math.round(count)));
    if (kind === 'reserve' || next === now) return current;
    this.#port.send({ type: 'AssignWorkers', kind, count: next });
    return { ...current, [kind]: next, reserve: current.reserve + now - next };
  }

  /** The rations there are, the usual one first (M10-02). */
  get rations(): readonly RationLevel[] {
    return RATION_LEVELS;
  }

  /** Has the colony eat its usual food, or less of it (M10-02); anything else is ignored. */
  setRation(level: string): void {
    if (isRationLevel(level)) this.#port.send({ type: 'SetRation', level });
  }

  /** Has those at the mould keep to themselves, or not (M10-03). */
  setQuarantine(on: boolean): void {
    this.#port.send({ type: 'SetQuarantine', on });
  }

  /** What a rule can be made of (M10-11), and the one a new row starts as. */
  get ruleOptions(): RuleOptions {
    return RULE_OPTIONS;
  }

  /** Sets the colony's „if … then …” rules anew, first to last (M10-11). */
  setRules(rules: readonly ColonyRule[]): void {
    const plain = rules.map(({ when, act, count, on }) => ({ when, act, count, on }));
    this.#port.send({ type: 'SetRules', rules: plain });
  }

  /**
   * A click on the garden at (x, z) mm: with a tool armed, places its mark there and disarms
   * it. False when no tool was armed (the click is for picking an ant).
   */
  placeMark(x: number, z: number): boolean {
    const kind = this.#tool;
    if (!kind) return false;
    this.#port.send({ type: 'MarkSurface', kind, x, z, radiusMm: this.#radiusMm });
    this.arm(null);
    return true;
  }

  clearMark(markId: number): void {
    this.#port.send({ type: 'ClearMark', markId });
  }

  /** Called when the tool is armed or disarmed. */
  onChange(listener: () => void): Unsubscribe {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  #changed(): void {
    for (const listener of this.#listeners) listener();
  }
}
