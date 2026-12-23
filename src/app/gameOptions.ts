import type { AwayDebugController } from '@application/controllers/AwayDebugController';
import type { DebugController } from '@application/controllers/DebugController';
import type { AudioPort } from '@application/ports/AudioPort';
import type { FrameScheduler } from '@application/ports/FrameScheduler';
import type { SaveArchive } from '@application/ports/SaveArchive';
import type { SaveProblem, SaveRepository } from '@application/ports/SaveRepository';
import type { SettingsStore } from '@application/ports/SettingsStore';
import type { StoragePersistence } from '@application/ports/StoragePersistence';
import type { WallClock } from '@application/ports/WallClock';
import type { AwayDebugPresenter } from '@application/presenters/AwayDebugPresenter';
import type { DebugPresenter } from '@application/presenters/DebugPresenter';
import type { LossesDebugPresenter } from '@application/presenters/LossesDebugPresenter';
import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import type { NestStart } from '@domain/nest/NestStart';
import type { SaveGame } from '@domain/sim/SaveGame';
import type { VoxelGrid } from '@domain/soil/VoxelGrid';
import type { Calendar } from '@domain/time/Calendar';
import type { GamePhase } from '@domain/time/GamePhase';
import type { CalendarMode } from '@domain/time/SeasonClock';
import type { GardenGround } from '@domain/world/GardenGround';
import type { Zone } from '@domain/world/Zone';

export interface GameOptions {
  /** Seed and phase of a new game; a resumed game takes both from its save. */
  readonly seed: number;
  readonly phase: GamePhase;
  readonly debug: boolean;
  /** A new game's workers (debug, M1-11); the starting colony's by default. */
  readonly workers?: number;
  /** A new game's difficulty (M2-03); the default one without it. */
  readonly difficulty?: DifficultyId;
  /** A new game's names from the new-game dialog (M2-03); without them the offered ones. */
  readonly colonyName?: string;
  readonly queenName?: string;
  /**
   * How a new game's nest begins (M3-04): the app starts in fresh soil; without it the ready
   * dug nest, as the tests and the measurement runs expect.
   */
  readonly nest?: NestStart;
  /**
   * How a new game's year passes (M4-01): the app names it (the garden year by default);
   * without it the real calendar, which the tests' still calendar keeps in June.
   */
  readonly year?: CalendarMode;
  /**
   * M10-09: a new game of the real calendar starts as the date says (the app asks for it);
   * without it always with the summer colony.
   */
  readonly byDate?: boolean;
  /** Debug (M4-01): the date shifted to this day of the year at the start, new or saved game. */
  readonly date?: number;
  /** The save to continue, or null (the default) for a new game. */
  readonly resume?: ResumedGame | null;
}

/** A save the repository loaded, and how loading went. */
export interface ResumedGame {
  readonly game: SaveGame;
  /** 0: the latest save; 1, 2…: an older copy, because the newer ones failed. */
  readonly copy: number;
  readonly problems: readonly SaveProblem[];
  readonly loadMs: number;
}

/** Platform services; tests pass fakes, the browser gets the real ones. */
export interface Platform {
  readonly wallClock: WallClock;
  readonly frames: FrameScheduler;
  /** Where the game is saved; without one nothing is (tests). */
  readonly saves?: SaveRepository | null;
  /** The copies beside the latest save, and the save as a file (M2-04); without it no saves page. */
  readonly archive?: SaveArchive | null;
  /** Whether the browser keeps the saves for good (M2-04). */
  readonly persistence?: StoragePersistence | null;
  /** Starts the page again (M2-04: after a restore or an import). */
  readonly reload?: () => void;
  /** The player's time zone (M1-12); without one UTC (tests). */
  readonly calendar?: Calendar;
  /** Where the device's settings are kept (M1-12); without one the defaults, unsaved (tests). */
  readonly settings?: SettingsStore | null;
  /** The game's sound (M5-01); without it silence (tests). */
  readonly audio?: AudioPort | null;
}

/** The places of the game: the garden patch and the nest slice under it. */
export interface GameWorld {
  readonly ground: GardenGround;
  /**
   * The 3D view's own copy of the garden's ground (M3-01b): the blueprint's, with the mound
   * mirrored from the port's `Mound` answers, so the view never holds the model's.
   */
  readonly sceneGround: GardenGround;
  readonly nest: VoxelGrid;
  /** The nest's chambers with a purpose. */
  readonly zones: readonly Zone[];
}

export interface DebugTools {
  readonly controller: DebugController;
  readonly presenter: DebugPresenter;
  /** Hunger, thirst and the dead (M2-03): its own presenter, beside the panel's big one. */
  readonly losses: LossesDebugPresenter;
  /** The absences (M2-05): a jump forward in time, and the last catch-up. */
  readonly away: {
    readonly controller: AwayDebugController;
    readonly presenter: AwayDebugPresenter;
  };
}
