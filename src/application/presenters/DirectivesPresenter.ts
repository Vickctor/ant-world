import type { Unsubscribe } from '@domain/core/EventBus';
import { MS_PER_MINUTE } from '@domain/core/units';
import type { HelpKind } from '@domain/labor/CrewPlan';
import { SHARE_KINDS, type ShareKind } from '@domain/labor/WorkKind';
import type { ShareTable } from '@domain/labor/WorkShares';
import type { NoteOption } from '@domain/notes/NoteOption';
import type { RejectionCode } from '@domain/sim/Command';
import type { MarkKind } from '@domain/world/MarkRegistry';
import type { ColonyController } from '../controllers/ColonyController';
import type { LaborInfo, MarkInfo, ShiftInfo, SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

/** One work's slider (M1-08). */
export interface WorkShareRow {
  readonly kind: ShareKind;
  /** Its share of the outside work, whole percent. */
  readonly percent: number;
  /** How many workers do it now. */
  readonly ants: number;
}

/** A decision note's shift while it runs (M2-06b): what it does, and how long at most. */
export interface ShiftRow {
  readonly option: NoteOption;
  /** Garden minutes until it ends at the latest (at least 1). */
  readonly leftMinutes: number;
}

/** One mark in the panel's list. */
export interface MarkRow {
  readonly id: number;
  readonly kind: MarkKind;
}

/** The colony's workers by where they are: outside, nursing, resting inside as a reserve. */
export interface CrewRow {
  readonly workers: number;
  readonly outside: number;
  readonly nurses: number;
  readonly resting: number;
}

const NO_CREW: CrewRow = { workers: 0, outside: 0, nurses: 0, resting: 0 };

export interface DirectivesViewModel {
  /** False without a colony and a garden (the panel is not shown). */
  readonly available: boolean;
  readonly shares: ShareTable | null;
  readonly works: readonly WorkShareRow[];
  /** A decision note's shift on top of the split, while it runs (M2-06b). */
  readonly shift: ShiftRow | null;
  /** Workers scouting now (they find food and aphids for every work). */
  readonly scouts: number;
  /** Where the colony's workers are now. */
  readonly crew: CrewRow;
  /** A meter is urgent and the reserve is out for this work (M2-07f); null otherwise. */
  readonly help: HelpKind | null;
  readonly marks: readonly MarkRow[];
  readonly maxMarks: number;
  /** The armed mark tool. */
  readonly tool: MarkKind | null;
  /** Why the player's last directive was turned down, until the next one. */
  readonly rejection: RejectionCode | null;
  /** What fills up, so that the queen lays less: the brood chambers (M3-02c) or the nest. */
  readonly filling: 'brood' | 'nest' | null;
}

/** The panel's limits: the marks the garden takes, and when the nest counts as filling up. */
export interface PanelLimits {
  readonly maxMarks: number;
  /** Grown ants at this share of the nest's room or more (COLONY_ROOM.fillingFrom). */
  readonly fillingFrom: number;
}

/** The commands the panel sends, whose rejections it shows. */
const DIRECTIVE_COMMANDS: readonly string[] = ['SetWorkShares', 'MarkSurface', 'ClearMark'];
const NO_WORKS: readonly WorkShareRow[] = [];
const NO_MARKS: readonly MarkRow[] = [];

/**
 * The directives panel's data (M1-08): the split of the outside work with how many ants do
 * each, the marks on the garden, the armed tool and the last refusal.
 */
export class DirectivesPresenter extends Presenter<DirectivesViewModel> {
  readonly #port: SimulationPort;
  readonly #controller: ColonyController;
  readonly #limits: PanelLimits;
  readonly #stop: Unsubscribe;
  #rejection: RejectionCode | null = null;

  constructor(port: SimulationPort, controller: ColonyController, limits: PanelLimits) {
    super(DirectivesPresenter.#build(port, controller, limits, null, null));
    this.#port = port;
    this.#controller = controller;
    this.#limits = limits;
    const stopRejections = port.on('CommandRejected', (event) => {
      if (!DIRECTIVE_COMMANDS.includes(event.command)) return;
      this.#rejection = event.reason;
      this.refresh();
    });
    // A new try (arming the tool) clears the last refusal; the button follows at once.
    const stopTool = controller.onChange(() => {
      if (controller.tool) this.#rejection = null;
      this.refresh();
    });
    this.#stop = () => {
      stopRejections();
      stopTool();
    };
  }

  dispose(): void {
    this.#stop();
  }

  protected compute(previous: DirectivesViewModel): DirectivesViewModel {
    return DirectivesPresenter.#build(
      this.#port,
      this.#controller,
      this.#limits,
      this.#rejection,
      previous,
    );
  }

  static #build(
    port: SimulationPort,
    controller: ColonyController,
    limits: PanelLimits,
    rejection: RejectionCode | null,
    previous: DirectivesViewModel | null,
  ): DirectivesViewModel {
    const directives = port.query({ type: 'Directives' });
    const marks = port.query({ type: 'Marks' });
    const labor = port.query({ type: 'Labor' });
    const shares = directives?.shares ?? null;
    return {
      available: shares !== null && marks !== null,
      shares,
      works: works(shares, labor, previous?.works ?? NO_WORKS),
      shift: shiftRow(port, directives?.shift ?? null, previous?.shift ?? null),
      scouts: labor?.scouts ?? 0,
      crew: crew(labor, previous?.crew ?? NO_CREW),
      help: directives?.help ?? null,
      marks: rows(marks?.marks ?? null, previous?.marks ?? NO_MARKS),
      maxMarks: limits.maxMarks,
      tool: controller.tool,
      rejection,
      filling: filling(port, limits.fillingFrom),
    };
  }
}

/** The sliders; the previous list when none changed, so the panel does not re-render. */
function works(
  shares: ShareTable | null,
  labor: LaborInfo | null,
  previous: readonly WorkShareRow[],
): readonly WorkShareRow[] {
  if (!shares) return NO_WORKS;
  const next = SHARE_KINDS.map((kind) => ({
    kind,
    percent: shares[kind],
    ants: antsAt(kind, labor),
  }));
  const same =
    next.length === previous.length &&
    next.every((row, k) => {
      const old = previous[k];
      return old?.kind === row.kind && old.percent === row.percent && old.ants === row.ants;
    });
  return same ? previous : next;
}

/** The running shift; the previous row while it says the same. */
function shiftRow(
  port: SimulationPort,
  shift: ShiftInfo | null,
  previous: ShiftRow | null,
): ShiftRow | null {
  if (!shift) return null;
  const left = shift.untilMs - port.query({ type: 'Time' }).worldMs;
  const leftMinutes = Math.max(1, Math.ceil(left / MS_PER_MINUTE));
  const same = previous?.option === shift.option && previous.leftMinutes === leftMinutes;
  return same ? previous : { option: shift.option, leftMinutes };
}

/** What slows the laying for want of room: the young's first, then the grown ants'. */
function filling(port: SimulationPort, from: number): DirectivesViewModel['filling'] {
  if (port.query({ type: 'Chambers' })?.crowded) return 'brood';
  const brood = port.query({ type: 'Brood' });
  return brood && brood.room > 0 && brood.ants >= from * brood.room ? 'nest' : null;
}

/** Where the workers are; the previous row while it says the same. */
function crew(labor: LaborInfo | null, previous: CrewRow): CrewRow {
  if (!labor) return NO_CREW;
  const outside =
    labor.scouts + labor.haulers + labor.tenders + labor.cleaners + (labor.diggers ?? 0);
  const nurses = labor.nurses;
  const resting = restingOf(labor);
  const same =
    previous.workers === labor.workers &&
    previous.outside === outside &&
    previous.nurses === nurses &&
    previous.resting === resting;
  return same ? previous : { workers: labor.workers, outside, nurses, resting };
}

/** How many workers do `kind` now. */
function antsAt(kind: ShareKind, labor: LaborInfo | null): number {
  if (!labor) return 0;
  if (kind === 'forage') return labor.haulers;
  if (kind === 'tend') return labor.tenders;
  if (kind === 'clean') return labor.cleaners;
  if (kind === 'dig') return labor.diggers ?? 0;
  if (kind === 'scout') return labor.scouts;
  if (kind === 'nurse') return labor.nurses;
  return restingOf(labor);
}

/** The workers neither out nor nursing: they rest in the nest. */
function restingOf(labor: LaborInfo): number {
  const outside =
    labor.scouts + labor.haulers + labor.tenders + labor.cleaners + (labor.diggers ?? 0);
  return Math.max(0, labor.workers - outside - labor.nurses);
}

/** The marks' list; the previous one while the marks stay the same. */
function rows(marks: readonly MarkInfo[] | null, previous: readonly MarkRow[]): readonly MarkRow[] {
  if (!marks || marks.length === 0) return NO_MARKS;
  const same =
    marks.length === previous.length &&
    marks.every((mark, k) => previous[k]?.id === mark.id && previous[k]?.kind === mark.kind);
  return same ? previous : marks.map((mark) => ({ id: mark.id, kind: mark.kind }));
}
