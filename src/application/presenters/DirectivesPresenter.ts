import type { Unsubscribe } from '@domain/core/EventBus';
import { WORK_KINDS, type WorkKind } from '@domain/labor/WorkKind';
import type { ShareTable } from '@domain/labor/WorkShares';
import type { RejectionCode } from '@domain/sim/Command';
import type { MarkKind } from '@domain/world/MarkRegistry';
import type { ColonyController } from '../controllers/ColonyController';
import type { LaborInfo, MarkInfo, SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

/** One work's slider (M1-08). */
export interface WorkShareRow {
  readonly kind: WorkKind;
  /** Its share of the outside work, whole percent. */
  readonly percent: number;
  /** How many workers do it now. */
  readonly ants: number;
}

/** One mark in the panel's list. */
export interface MarkRow {
  readonly id: number;
  readonly kind: MarkKind;
}

export interface DirectivesViewModel {
  /** False without a colony and a garden (the panel is not shown). */
  readonly available: boolean;
  readonly shares: ShareTable | null;
  readonly works: readonly WorkShareRow[];
  /** Workers scouting now (they find food and aphids for every work). */
  readonly scouts: number;
  readonly marks: readonly MarkRow[];
  readonly maxMarks: number;
  /** The armed mark tool. */
  readonly tool: MarkKind | null;
  /** Why the player's last directive was turned down, until the next one. */
  readonly rejection: RejectionCode | null;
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
  readonly #maxMarks: number;
  readonly #stop: Unsubscribe;
  #rejection: RejectionCode | null = null;

  constructor(port: SimulationPort, controller: ColonyController, maxMarks: number) {
    super(DirectivesPresenter.#build(port, controller, maxMarks, null, null));
    this.#port = port;
    this.#controller = controller;
    this.#maxMarks = maxMarks;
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
      this.#maxMarks,
      this.#rejection,
      previous,
    );
  }

  static #build(
    port: SimulationPort,
    controller: ColonyController,
    maxMarks: number,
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
      scouts: labor?.scouts ?? 0,
      marks: rows(marks?.marks ?? null, previous?.marks ?? NO_MARKS),
      maxMarks,
      tool: controller.tool,
      rejection,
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
  const next = WORK_KINDS.map((kind) => ({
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

/** How many workers do `kind` now. */
function antsAt(kind: WorkKind, labor: LaborInfo | null): number {
  if (!labor) return 0;
  if (kind === 'forage') return labor.haulers;
  if (kind === 'tend') return labor.tenders;
  return labor.cleaners;
}

/** The marks' list; the previous one while the marks stay the same. */
function rows(marks: readonly MarkInfo[] | null, previous: readonly MarkRow[]): readonly MarkRow[] {
  if (!marks || marks.length === 0) return NO_MARKS;
  const same =
    marks.length === previous.length &&
    marks.every((mark, k) => previous[k]?.id === mark.id && previous[k]?.kind === mark.kind);
  return same ? previous : marks.map((mark) => ({ id: mark.id, kind: mark.kind }));
}
