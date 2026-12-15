import { type EpochMs, epochMs } from '@domain/core/units';
import type { ReplaceCause, SaveCopy, SaveCopyKind, TimedSave } from '../ports/SaveArchive';
import type { SaveProblem } from '../ports/SaveRepository';
import type {
  PersistenceState,
  SavesActivity,
  SavesController,
  SavesFailure,
} from '../saves/SavesController';
import { type SaveSummary, summarizeSave } from '../saves/saveSummary';
import { Presenter } from './Presenter';

/** A copy on the saves page. */
export interface SaveCopyRow {
  readonly id: string;
  readonly kind: SaveCopyKind;
  readonly savedAt: EpochMs | null;
  /** Null where the copy does not load: `problem` says why, and it can only be downloaded. */
  readonly summary: SaveSummary | null;
  readonly problem: SaveProblem | null;
  readonly cause: ReplaceCause | null;
}

/** A file read for import. */
export interface ImportRow {
  readonly savedAt: EpochMs;
  readonly summary: SaveSummary;
}

export interface SavesViewModel {
  /** A colony is being played; false on the restore page. */
  readonly running: boolean;
  /** The machine's wall time of this session's last save; null before the first. */
  readonly lastSavedAt: EpochMs | null;
  readonly persistence: PersistenceState;
  /** The copies the page offers; null until they are listed. */
  readonly copies: readonly SaveCopyRow[] | null;
  readonly activity: SavesActivity;
  readonly failure: SavesFailure;
  readonly pendingImport: ImportRow | null;
  readonly importProblem: SaveProblem | null;
  /** The game started from an older copy of the ring, because the latest did not load. */
  readonly fellBack: boolean;
  /** How long the line telling it shows. */
  readonly fellBackShowMs: number;
}

export interface SavesPresenterDeps {
  readonly controller: SavesController;
  /** This session's last save (`SaveService.stats.savedAt`, 0 before the first). */
  readonly lastSavedAt: () => number;
  readonly fellBack: boolean;
  readonly fellBackShowMs: number;
}

/**
 * The saves page (M2-04, ADR-0036). While a colony is played it offers the daily copies and the
 * previous one; on the restore page, every copy, the broken ones to download. It refreshes with
 * the other presenters, and at once when the controller changes.
 */
export class SavesPresenter extends Presenter<SavesViewModel> {
  readonly #deps: SavesPresenterDeps;
  /** The rows of the last listed copies, built once per list. */
  #rows: { readonly from: readonly SaveCopy[]; readonly rows: readonly SaveCopyRow[] } | null =
    null;
  #import: { readonly from: TimedSave; readonly row: ImportRow } | null = null;

  constructor(deps: SavesPresenterDeps) {
    super(build(deps, null, null));
    this.#deps = deps;
    deps.controller.subscribe(() => this.refresh());
  }

  protected compute(): SavesViewModel {
    return build(this.#deps, this.#rowsOf(), this.#importOf());
  }

  #rowsOf(): readonly SaveCopyRow[] | null {
    const { copies } = this.#deps.controller.state;
    if (copies === null) return null;
    if (this.#rows?.from !== copies) {
      const running = this.#deps.controller.running;
      this.#rows = { from: copies, rows: copies.filter((copy) => offered(copy, running)).map(row) };
    }
    return this.#rows.rows;
  }

  #importOf(): ImportRow | null {
    const pending = this.#deps.controller.state.pendingImport;
    if (pending === null) return null;
    if (this.#import?.from !== pending) {
      this.#import = {
        from: pending,
        row: { savedAt: pending.savedAt, summary: summarizeSave(pending.game) },
      };
    }
    return this.#import.row;
  }
}

function build(
  deps: SavesPresenterDeps,
  copies: readonly SaveCopyRow[] | null,
  pendingImport: ImportRow | null,
): SavesViewModel {
  const { controller } = deps;
  const state = controller.state;
  const savedAt = deps.lastSavedAt();
  return {
    running: controller.running,
    lastSavedAt: savedAt > 0 ? epochMs(savedAt) : null,
    persistence: state.persistence,
    copies,
    activity: state.activity,
    failure: state.failure,
    pendingImport,
    importProblem: state.importProblem,
    fellBack: deps.fellBack,
    fellBackShowMs: deps.fellBackShowMs,
  };
}

/**
 * While a colony is played, the ring holds its own last minutes: only the daily copies and the
 * previous one are worth going back to. On the restore page every copy shows.
 */
function offered(copy: SaveCopy, running: boolean): boolean {
  return !running || copy.kind === 'daily' || copy.kind === 'previous';
}

function row(copy: SaveCopy): SaveCopyRow {
  return {
    id: copy.id,
    kind: copy.kind,
    savedAt: copy.savedAt,
    summary: copy.game ? summarizeSave(copy.game) : null,
    problem: copy.problem,
    cause: copy.cause,
  };
}
