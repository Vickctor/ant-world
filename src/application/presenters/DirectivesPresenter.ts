import type { RationLevel } from '@domain/colony/Rationing';
import type { RuleData } from '@domain/colonyRules/ColonyRules';
import type { Unsubscribe } from '@domain/core/EventBus';
import { MS_PER_MINUTE } from '@domain/core/units';
import type { HelpKind } from '@domain/labor/CrewPlan';
import { SHARE_KINDS, type ShareKind } from '@domain/labor/WorkKind';
import type { ShareTable } from '@domain/labor/WorkShares';
import type { NoteOption } from '@domain/notes/NoteOption';
import type { RejectionCode } from '@domain/sim/Command';
import type { MarkKind } from '@domain/world/MarkRegistry';
import type { ColonyController } from '../controllers/ColonyController';
import type { CrewUnit } from '../ports/SettingsStore';
import type { ReasonsInfo, WorkReason } from '../queries/reasonAnswers';
import type {
  DirectivesInfo,
  LaborInfo,
  MarkInfo,
  ShiftInfo,
  SimulationPort,
} from '../SimulationPort';
import { sameReason } from './antReason';
import { Presenter } from './Presenter';

/** One work's row (M1-08; in whole workers since MS-01b). The free workers have none. */
export interface WorkShareRow {
  readonly kind: CrewKind;
  /** How many workers the player assigned to it. */
  readonly assigned: number;
  /** How many do it now. */
  readonly working: number;
  /** How many of its workers found none, and scout for it (foragers and tenders). */
  readonly searching: number;
  /** Why the work has the ants it has (M10-12). */
  readonly reason: WorkReason | null;
}

/** The works the player assigns workers to: every share kind but the free ones. */
export type CrewKind = Exclude<ShareKind, 'reserve'>;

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
  /** The player's split in whole workers; the reserve is the free ones. */
  readonly shares: ShareTable | null;
  /** How many of the reserve are in squads (MS-05b): no work can have them. */
  readonly inSquads: number;
  /** How the numbers are written: workers, or percent of them all. */
  readonly unit: CrewUnit;
  readonly works: readonly WorkShareRow[];
  /** A decision note's shift on top of the split, while it runs (M2-06b). */
  readonly shift: ShiftRow | null;
  /** Workers scouting now (they find food and aphids for every work). */
  readonly scouts: number;
  /** What keeps everyone in now (M10-12), else null. */
  readonly stayIn: ReasonsInfo['stayIn'];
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
  /** How sparingly the colony eats (M10-02). */
  readonly ration: RationLevel;
  /** Those at the mould keep to themselves (M10-03). */
  readonly quarantine: boolean;
  /** The player's rules (M10-11), and how many fit. */
  readonly rules: readonly RuleData[];
  readonly ruleSlots: number;
  /** The store chambers are full of sugar: the tenders wait (M3-02c, M5-02h). */
  readonly sugarFull: boolean;
}

/** Where the way of writing the split comes from (the device's settings). */
export interface UnitSetting {
  readonly crewUnit: CrewUnit;
}

/** The panel's limits: the marks the garden takes, and when the nest counts as filling up. */
export interface PanelLimits {
  readonly maxMarks: number;
  /** Grown ants at this share of the nest's room or more (COLONY_ROOM.fillingFrom). */
  readonly fillingFrom: number;
}

/** The commands the panel sends, whose rejections it shows. */
const DIRECTIVE_COMMANDS: readonly string[] = [
  'AssignWorkers',
  'SetRation',
  'SetQuarantine',
  'SetRules',
  'MarkSurface',
  'ClearMark',
];
const CREW_KINDS = SHARE_KINDS.filter((kind): kind is CrewKind => kind !== 'reserve');
const NO_WORKS: readonly WorkShareRow[] = [];
const NO_CHOICES: Pick<DirectivesViewModel, 'ration' | 'quarantine' | 'rules' | 'ruleSlots'> = {
  ration: 'full',
  quarantine: false,
  rules: [],
  ruleSlots: 0,
};
const NO_MARKS: readonly MarkRow[] = [];

/**
 * The directives panel's data (M1-08): the split of the outside work with how many ants do
 * each, the marks on the garden, the armed tool and the last refusal.
 */
export class DirectivesPresenter extends Presenter<DirectivesViewModel> {
  readonly #port: SimulationPort;
  readonly #controller: ColonyController;
  readonly #settings: UnitSetting;
  readonly #limits: PanelLimits;
  readonly #stop: Unsubscribe;
  #rejection: RejectionCode | null = null;

  constructor(
    port: SimulationPort,
    controller: ColonyController,
    settings: UnitSetting,
    limits: PanelLimits,
  ) {
    super(DirectivesPresenter.#build(port, controller, settings, limits, null, null));
    this.#port = port;
    this.#controller = controller;
    this.#settings = settings;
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
      this.#settings,
      this.#limits,
      this.#rejection,
      previous,
    );
  }

  static #build(
    port: SimulationPort,
    controller: ColonyController,
    settings: UnitSetting,
    limits: PanelLimits,
    rejection: RejectionCode | null,
    previous: DirectivesViewModel | null,
  ): DirectivesViewModel {
    const directives = port.query({ type: 'Directives' });
    const marks = port.query({ type: 'Marks' });
    const labor = port.query({ type: 'Labor' });
    const reasons = port.query({ type: 'Reasons' });
    const shares = directives?.shares ?? null;
    return {
      available: shares !== null && marks !== null,
      shares,
      inSquads: directives?.inSquads ?? 0,
      unit: settings.crewUnit,
      works: works(shares, labor, reasons, previous?.works ?? NO_WORKS),
      stayIn: reasons?.stayIn ?? null,
      shift: shiftRow(port, directives?.shift ?? null, previous?.shift ?? null),
      scouts: labor?.scouts ?? 0,
      crew: crew(labor, previous?.crew ?? NO_CREW),
      help: directives?.help ?? null,
      marks: rows(marks?.marks ?? null, previous?.marks ?? NO_MARKS),
      maxMarks: limits.maxMarks,
      tool: controller.tool,
      rejection,
      filling: filling(port, limits.fillingFrom),
      ...choices(directives),
      sugarFull: port.query({ type: 'Chambers' })?.full.sugar ?? false,
    };
  }
}

/** How the colony eats, what it does at the mould, and the player's rules (M10). */
function choices(directives: DirectivesInfo | null) {
  if (!directives) return NO_CHOICES;
  const { ration, quarantine, rules, ruleSlots } = directives;
  return { ration, quarantine, rules, ruleSlots };
}

/** The rows; the previous list when none changed, so the panel does not re-render. */
function works(
  shares: ShareTable | null,
  labor: LaborInfo | null,
  reasons: ReasonsInfo | null,
  previous: readonly WorkShareRow[],
): readonly WorkShareRow[] {
  if (!shares) return NO_WORKS;
  // Foragers and tenders without work look round the nest (MS-04): counted with their own work,
  // so that a row's numbers are about the workers assigned to it.
  let extra = labor?.searchers ?? 0;
  const next = CREW_KINDS.map((kind): WorkShareRow => {
    const assigned = shares[kind];
    const working = workingAt(kind, labor, assigned);
    const searches = kind === 'forage' || kind === 'tend';
    const searching = searches ? Math.min(extra, Math.max(0, assigned - working)) : 0;
    extra -= searching;
    const reason = reasons?.works[kind] ?? null;
    return { kind, assigned, working, searching, reason };
  });
  const same =
    next.length === previous.length &&
    next.every((row, k) => {
      const old = previous[k];
      return (
        old?.kind === row.kind &&
        old.assigned === row.assigned &&
        old.working === row.working &&
        old.searching === row.searching &&
        sameReason(old.reason, row.reason)
      );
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
  const outside = outsideOf(labor);
  const nurses = labor.nurses;
  const resting = restingOf(labor);
  const same =
    previous.workers === labor.workers &&
    previous.outside === outside &&
    previous.nurses === nurses &&
    previous.resting === resting;
  return same ? previous : { workers: labor.workers, outside, nurses, resting };
}

/** How many workers do `kind` now; of the scouts, those assigned to it. */
function workingAt(kind: CrewKind, labor: LaborInfo | null, assigned: number): number {
  if (!labor) return 0;
  if (kind === 'forage') return labor.haulers;
  if (kind === 'tend') return labor.tenders;
  if (kind === 'clean') return labor.cleaners;
  if (kind === 'dig') return labor.diggers ?? 0;
  if (kind === 'scout') return Math.min(labor.scouts, assigned);
  if (kind === 'guard') return labor.guards ?? 0;
  return labor.nurses;
}

/** The workers neither out nor nursing: they rest in the nest. */
function restingOf(labor: LaborInfo): number {
  const outside = outsideOf(labor);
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

/** The workers out of the nest. */
function outsideOf(labor: LaborInfo): number {
  const { scouts, searchers = 0, haulers, tenders, cleaners, diggers = 0, guards = 0 } = labor;
  return scouts + searchers + haulers + tenders + cleaners + diggers + guards;
}
